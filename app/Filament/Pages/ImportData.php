<?php

namespace App\Filament\Pages;

use App\Services\Import\StudentImport;
use App\Services\Import\SubjectImport;
use BackedEnum;
use Filament\Actions\Action;
use Filament\Forms\Components\FileUpload;
use Filament\Forms\Components\Radio;
use Filament\Forms\Components\Toggle;
use Filament\Notifications\Notification;
use Filament\Pages\Page;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Illuminate\Support\Facades\Storage;
use RuntimeException;

/**
 * นำเข้ารายชื่อนักเรียนหรือวิชาจากไฟล์ Excel/CSV เป็นสองขั้น: ตรวจไฟล์ (ไม่บันทึก) แล้วจึงนำเข้า
 * การนำเข้าอ่านไฟล์และตรวจใหม่ฝั่งเซิร์ฟเวอร์ทุกครั้ง ไม่เชื่อผลตรวจที่เก็บใน Livewire
 */
class ImportData extends Page
{
    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedArrowUpTray;

    protected static ?string $navigationLabel = 'นำเข้าข้อมูล';

    protected static ?string $title = 'นำเข้าข้อมูลจาก Excel';

    protected static ?int $navigationSort = 90;

    protected string $view = 'filament.pages.import-data';

    /** @var array<string, mixed> */
    public ?array $data = [];

    /** ผลตรวจสำหรับแสดง (ไม่ใช้ตอนบันทึก) */
    public ?array $preview = null;

    public ?string $storedPath = null;

    private const PREVIEW_ROWS = 300;

    public function mount(): void
    {
        $this->form->fill(['type' => 'students', 'update_existing' => true, 'create_classrooms' => true]);
    }

    public function form(Schema $schema): Schema
    {
        return $schema->components([
            Radio::make('type')
                ->label('ข้อมูลที่นำเข้า')
                ->options(['students' => 'รายชื่อนักเรียน', 'subjects' => 'วิชาตามหลักสูตร'])
                ->inline()
                ->live()
                ->afterStateUpdated(fn () => $this->resetPreview())
                ->required(),
            FileUpload::make('file')
                ->label('ไฟล์ .xlsx หรือ .csv')
                ->helperText('หัวตารางเป็นภาษาไทยหรืออังกฤษก็ได้ ระบบหาแถวหัวตารางเอง ไฟล์ .xls แบบเก่าให้บันทึกเป็น .xlsx ก่อน ดาวน์โหลดไฟล์ตัวอย่างได้ที่มุมขวาบน')
                ->disk('local')
                ->directory('imports')
                ->visibility('private')
                ->acceptedFileTypes([
                    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
                    'application/zip',
                    'text/csv',
                    'text/plain',
                    'application/csv',
                    'application/vnd.ms-excel',
                ])
                ->maxSize(10240)
                ->afterStateUpdated(fn () => $this->resetPreview())
                ->required(),
            Toggle::make('update_existing')
                ->label('อัปเดตข้อมูลเดิมให้ตรงกับไฟล์')
                ->helperText(fn (Get $get) => $get('type') === 'students'
                    ? 'นักเรียนที่มีอยู่แล้วจะถูกแก้ชื่อและชั้นตามไฟล์ (ย้ายชั้นแล้วระบบลงทะเบียนรายวิชาของชั้นใหม่ให้) รหัสผ่านไม่เปลี่ยน'
                    : 'วิชาที่มีอยู่แล้วจะถูกแก้ชื่อและหน่วยกิตตามไฟล์'),
            Toggle::make('create_classrooms')
                ->label('สร้างชั้นเรียนที่ยังไม่มีให้อัตโนมัติ')
                ->visible(fn (Get $get) => $get('type') === 'students'),
        ])->statePath('data');
    }

    protected function getHeaderActions(): array
    {
        return [
            Action::make('studentTemplate')
                ->label('ตัวอย่างไฟล์นักเรียน')
                ->icon(Heroicon::OutlinedArrowDownTray)
                ->color('gray')
                ->action(fn () => response()->download(StudentImport::template(), 'ตัวอย่างนำเข้านักเรียน.xlsx')->deleteFileAfterSend()),
            Action::make('subjectTemplate')
                ->label('ตัวอย่างไฟล์วิชา')
                ->icon(Heroicon::OutlinedArrowDownTray)
                ->color('gray')
                ->action(fn () => response()->download(SubjectImport::template(), 'ตัวอย่างนำเข้าวิชา.xlsx')->deleteFileAfterSend()),
        ];
    }

    public function check(): void
    {
        $state = $this->form->getState();
        $this->storedPath = is_array($state['file']) ? reset($state['file']) : $state['file'];

        try {
            $analysis = $this->analyze();
        } catch (RuntimeException $e) {
            $this->resetPreview();
            Notification::make()->danger()->title('อ่านไฟล์ไม่ได้')->body($e->getMessage())->send();

            return;
        }

        $order = ['error' => 0, 'create' => 1, 'update' => 2, 'skip' => 3, 'same' => 4];
        $rows = collect($analysis['rows'])->sortBy(fn ($r) => [$order[$r['action']], $r['line']])->values();

        $this->preview = [
            'type' => $state['type'],
            'counts' => $analysis['counts'],
            'total' => $rows->count(),
            'new_classrooms' => $analysis['new_classrooms'],
            'rows' => $rows->take(self::PREVIEW_ROWS)->all(),
        ];
    }

    public function import(): void
    {
        if (! $this->preview) {
            return;
        }

        try {
            $analysis = $this->analyze();
        } catch (RuntimeException $e) {
            Notification::make()->danger()->title('อ่านไฟล์ไม่ได้')->body($e->getMessage())->send();

            return;
        }

        $stats = $this->importer()::apply($analysis);
        $errors = $analysis['counts']['error'];

        Notification::make()->success()->title('นำเข้าเรียบร้อย')
            ->body("เพิ่มใหม่ {$stats['created']} • อัปเดต {$stats['updated']}"
                .($stats['classrooms'] ? " • สร้างชั้นเรียน {$stats['classrooms']}" : '')
                .($errors ? " • ข้าม {$errors} แถวที่ผิด" : ''))
            ->persistent()
            ->send();

        $this->deleteUpload();
        $this->preview = null;
        $this->form->fill(['type' => $this->data['type'] ?? 'students', 'update_existing' => true, 'create_classrooms' => true]);
    }

    public function resetPreview(): void
    {
        $this->preview = null;
    }

    private function analyze(): array
    {
        $path = (string) $this->storedPath;
        // path มาจาก Livewire (แก้ได้ฝั่ง client) ยอมรับเฉพาะไฟล์ในโฟลเดอร์ imports
        if (! preg_match('#^imports/[^/]+$#', $path) || ! Storage::disk('local')->exists($path)) {
            throw new RuntimeException('ไม่พบไฟล์ที่อัปโหลด กรุณาเลือกไฟล์ใหม่');
        }

        $rows = $this->importer()::read(Storage::disk('local')->path($path));
        $update = (bool) ($this->data['update_existing'] ?? true);

        return $this->importer() === StudentImport::class
            ? StudentImport::analyze($rows, $update, (bool) ($this->data['create_classrooms'] ?? true))
            : SubjectImport::analyze($rows, $update);
    }

    /**
     * @return class-string<StudentImport|SubjectImport>
     */
    private function importer(): string
    {
        return ($this->data['type'] ?? 'students') === 'subjects' ? SubjectImport::class : StudentImport::class;
    }

    private function deleteUpload(): void
    {
        if ($this->storedPath && preg_match('#^imports/[^/]+$#', $this->storedPath)) {
            Storage::disk('local')->delete($this->storedPath);
        }
        $this->storedPath = null;
    }
}
