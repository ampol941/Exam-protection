<?php

namespace App\Console\Commands;

use App\Services\Import\StudentImport;
use App\Services\Import\SubjectImport;
use Illuminate\Console\Command;
use RuntimeException;

/**
 * นำเข้าจากบรรทัดคำสั่ง (ใช้กับไฟล์ใหญ่ หรือทำบนเซิร์ฟเวอร์โดยตรง) ผลเหมือนหน้า /admin "นำเข้าข้อมูล"
 */
class ImportDataCommand extends Command
{
    protected $signature = 'import:data
        {type : students หรือ subjects}
        {file : ไฟล์ .xlsx หรือ .csv}
        {--dry-run : ตรวจอย่างเดียว ไม่บันทึก}
        {--no-update : ไม่แก้ข้อมูลที่มีอยู่แล้ว}
        {--no-create-classrooms : ไม่สร้างชั้นเรียนใหม่ (แถวที่ชั้นไม่มีในระบบจะผิด)}';

    protected $description = 'นำเข้ารายชื่อนักเรียนหรือวิชาจากไฟล์ Excel/CSV';

    public function handle(): int
    {
        $type = $this->argument('type');
        if (! in_array($type, ['students', 'subjects'], true)) {
            $this->error('type ต้องเป็น students หรือ subjects');

            return self::INVALID;
        }

        $file = $this->argument('file');
        if (! is_file($file)) {
            $this->error("ไม่พบไฟล์ {$file}");

            return self::FAILURE;
        }

        try {
            $rows = $type === 'students' ? StudentImport::read($file) : SubjectImport::read($file);
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }

        $update = ! $this->option('no-update');
        $analysis = $type === 'students'
            ? StudentImport::analyze($rows, $update, ! $this->option('no-create-classrooms'))
            : SubjectImport::analyze($rows, $update);

        $errors = array_filter($analysis['rows'], fn ($r) => $r['action'] === 'error');
        if ($errors) {
            $this->warn('แถวที่ผิด (จะถูกข้าม):');
            $this->table(['แถว', 'ข้อมูล', 'ปัญหา'], array_map(fn ($r) => [
                $r['line'],
                $r['student_number'] ?? $r['code'],
                implode(' • ', $r['messages']),
            ], array_slice($errors, 0, 100)));
        }

        $c = $analysis['counts'];
        $this->info("เพิ่มใหม่ {$c['create']} • อัปเดต {$c['update']} • ไม่เปลี่ยน {$c['same']} • ข้าม {$c['skip']} • ผิด {$c['error']}");
        if ($analysis['new_classrooms']) {
            $this->line('ชั้นเรียนใหม่: '.implode(', ', $analysis['new_classrooms']));
        }

        if ($this->option('dry-run')) {
            $this->comment('--dry-run: ยังไม่ได้บันทึก');

            return self::SUCCESS;
        }

        $stats = $type === 'students' ? StudentImport::apply($analysis) : SubjectImport::apply($analysis);
        $this->info("บันทึกแล้ว: เพิ่ม {$stats['created']} • อัปเดต {$stats['updated']} • สร้างชั้นเรียน {$stats['classrooms']}");

        return self::SUCCESS;
    }
}
