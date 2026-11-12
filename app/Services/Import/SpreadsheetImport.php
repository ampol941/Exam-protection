<?php

namespace App\Services\Import;

use Illuminate\Support\Str;
use RuntimeException;
use Spatie\SimpleExcel\SimpleExcelReader;

/**
 * อ่านไฟล์ Excel (.xlsx) หรือ CSV ที่หัวตารางเป็นภาษาไทยหรืออังกฤษ แล้วแปลงเป็นแถวตามชื่อคอลัมน์มาตรฐาน
 *
 * - หาแถวหัวตารางเองใน 15 แถวแรก (ไฟล์จากระบบทะเบียนมักมีชื่อรายงานอยู่บนสุด)
 * - CSV ที่บันทึกจาก Excel ภาษาไทยมักเป็น Windows-874 แปลงเป็น UTF-8 ให้
 * - ไม่รองรับ .xls แบบเก่า ต้องบันทึกเป็น .xlsx หรือ CSV ก่อน
 */
abstract class SpreadsheetImport
{
    public const MAX_ROWS = 5000;

    /**
     * ชื่อคอลัมน์มาตรฐาน => ชื่อหัวตารางที่ยอมรับ
     *
     * @return array<string, array<int, string>>
     */
    abstract public static function columns(): array;

    /** คอลัมน์ที่ใช้หาแถวหัวตาราง */
    abstract protected static function keyColumn(): string;

    /**
     * @return array<int, array{line: int, values: array<string, string>}>
     */
    public static function read(string $path, ?string $extension = null): array
    {
        $extension = strtolower($extension ?? pathinfo($path, PATHINFO_EXTENSION));
        if ($extension === 'xls') {
            throw new RuntimeException('ไม่รองรับไฟล์ .xls แบบเก่า กรุณาเปิดใน Excel แล้วบันทึกเป็น .xlsx หรือ CSV');
        }
        if (! in_array($extension, ['xlsx', 'csv', 'txt'], true)) {
            throw new RuntimeException('รองรับเฉพาะไฟล์ .xlsx และ .csv');
        }

        $temp = null;
        if ($extension !== 'xlsx') {
            [$path, $temp] = [self::utf8Csv($path), true];
        }

        try {
            // เก็บแถวว่างไว้ เลขแถวที่รายงานจึงตรงกับเลขแถวใน Excel
            $reader = SimpleExcelReader::create($path, $extension === 'xlsx' ? 'xlsx' : 'csv')->noHeaderRow()->preserveEmptyRows();
            if ($extension !== 'xlsx') {
                $reader->useDelimiter(self::guessDelimiter($path));
            }
            $raw = $reader->take(self::MAX_ROWS + 16)->getRows()->map(fn ($row) => array_values($row))->all();
        } finally {
            if ($temp) {
                @unlink($path);
            }
        }

        $headerIndex = null;
        $map = [];
        foreach (array_slice($raw, 0, 15, true) as $i => $row) {
            $candidate = static::mapHeaders($row);
            if (isset($candidate[static::keyColumn()])) {
                [$headerIndex, $map] = [$i, $candidate];
                break;
            }
        }
        if ($headerIndex === null) {
            $aliases = implode(', ', array_slice(static::columns()[static::keyColumn()], 0, 3));
            throw new RuntimeException("ไม่พบหัวตารางคอลัมน์ที่จำเป็น ({$aliases}) ใน 15 แถวแรกของไฟล์");
        }

        $rows = [];
        foreach (array_slice($raw, $headerIndex + 1, null, true) as $i => $row) {
            $values = [];
            foreach ($map as $column => $index) {
                $values[$column] = self::cell($row[$index] ?? null);
            }
            if (implode('', $values) === '') {
                continue; // แถวว่าง
            }
            $rows[] = ['line' => $i + 1, 'values' => $values];
        }

        if (count($rows) > self::MAX_ROWS) {
            throw new RuntimeException('ไฟล์มีมากกว่า '.self::MAX_ROWS.' แถว กรุณาแบ่งเป็นหลายไฟล์');
        }

        return $rows;
    }

    /**
     * @param  array<int, mixed>  $row
     * @return array<string, int>  ชื่อคอลัมน์มาตรฐาน => ตำแหน่งในแถว
     */
    protected static function mapHeaders(array $row): array
    {
        $lookup = [];
        foreach (static::columns() as $column => $aliases) {
            foreach ($aliases as $alias) {
                $lookup[self::normalizeHeader($alias)] = $column;
            }
        }

        $map = [];
        foreach ($row as $index => $header) {
            $key = self::normalizeHeader((string) self::cell($header));
            if ($key !== '' && isset($lookup[$key]) && ! isset($map[$lookup[$key]])) {
                $map[$lookup[$key]] = $index;
            }
        }

        return $map;
    }

    public static function normalizeHeader(string $header): string
    {
        return mb_strtolower(preg_replace('/[\s._\-\/()*:]+/u', '', $header));
    }

    /**
     * ค่าในช่องเป็นข้อความ ตัวเลขจาก Excel เช่น 66209010001.0 → "66209010001"
     */
    protected static function cell(mixed $value): string
    {
        if ($value instanceof \DateTimeInterface) {
            return $value->format('Y-m-d');
        }
        if (is_float($value) && floor($value) === $value && abs($value) < 1e15) {
            return number_format($value, 0, '.', '');
        }

        return trim(preg_replace('/\s+/u', ' ', str_replace("\u{00A0}", ' ', (string) $value)));
    }

    private static function utf8Csv(string $path): string
    {
        $content = (string) file_get_contents($path);
        $content = preg_replace('/^\xEF\xBB\xBF/', '', $content);
        if (! mb_check_encoding($content, 'UTF-8')) {
            $converted = @iconv('WINDOWS-874', 'UTF-8//IGNORE', $content);
            $content = $converted !== false ? $converted : $content;
        }
        $temp = tempnam(sys_get_temp_dir(), 'import').'.csv';
        file_put_contents($temp, $content);

        return $temp;
    }

    private static function guessDelimiter(string $path): string
    {
        $handle = fopen($path, 'r');
        $line = (string) fgets($handle);
        fclose($handle);
        $counts = [',' => substr_count($line, ','), ';' => substr_count($line, ';'), "\t" => substr_count($line, "\t")];
        arsort($counts);

        return (string) array_key_first($counts);
    }

    /**
     * ชื่อไฟล์ชั่วคราวสำหรับไฟล์ตัวอย่าง
     */
    protected static function tempPath(string $name): string
    {
        return sys_get_temp_dir().'/'.Str::random(8).'-'.$name;
    }
}
