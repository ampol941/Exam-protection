<?php

namespace App\Filament\Resources\Courses;

use App\Filament\Resources\Courses\Pages\ManageCourses;
use App\Models\AcademicTerm;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\Subject;
use App\Models\User;
use BackedEnum;
use Filament\Actions\BulkAction;
use Filament\Actions\BulkActionGroup;
use Filament\Actions\DeleteAction;
use Filament\Actions\DeleteBulkAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Placeholder;
use Filament\Forms\Components\Select;
use Filament\Notifications\Notification;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;

/**
 * ผู้ดูแลกำหนดว่ารายวิชาไหนครูคนไหนสอน ครูเห็นและจัดการได้เฉพาะรายวิชาของตัวเอง (owner_id)
 * เปลี่ยนครูผู้สอนแล้ว ข้อสอบในรายวิชาย้ายไปเป็นของครูคนใหม่ด้วย (Course::booted)
 */
class CourseResource extends Resource
{
    private const STATUSES = ['draft' => 'ฉบับร่าง', 'published' => 'เปิดสอบ', 'archived' => 'จบภาคแล้ว'];

    private const DELETE_NOTE = 'การลงทะเบียนของนักเรียนและรายการข้อสอบในรายวิชาจะถูกลบ ส่วนแบบทดสอบและผลสอบยังอยู่กับครูผู้สอน ย้อนกลับไม่ได้ ถ้าแค่จบภาคเรียน ให้เปลี่ยนสถานะเป็น "จบภาคแล้ว" แทน';

    protected static ?string $model = Course::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedAcademicCap;

    protected static ?string $modelLabel = 'รายวิชา';

    protected static ?string $pluralModelLabel = 'รายวิชา';

    protected static ?int $navigationSort = 3;

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            Placeholder::make('course')
                ->label('รายวิชา')
                ->content(fn (?Course $record) => $record ? "{$record->subject?->code} {$record->title} (ภาค {$record->term?->label})" : '-'),
            Placeholder::make('classrooms')
                ->label('ชั้นเรียน')
                ->content(fn (?Course $record) => $record?->classrooms->pluck('label')->join(', ') ?: '-'),
            self::teacherSelect('owner_id'),
            Select::make('status')->label('สถานะ')->options(self::STATUSES)->required()->native(false),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->modifyQueryUsing(fn (Builder $query) => $query->with(['subject', 'term', 'owner', 'classrooms'])
                ->withCount(['enrollments' => fn ($q) => $q->where('status', 'active')]))
            // คอลัมน์น้อยและสั้น ให้ตารางพอดีจอโน้ตบุ๊กโดยไม่ต้องเลื่อนซ้ายขวา
            ->columns([
                TextColumn::make('title')->label('รายวิชา')
                    ->weight('bold')
                    ->description(fn (Course $record) => trim("{$record->subject?->code} • ภาค {$record->term?->label}"))
                    ->wrap()
                    ->searchable(query: fn (Builder $query, string $search) => $query->where(fn (Builder $q) => $q
                        ->where('title', 'like', "%{$search}%")
                        ->orWhereHas('subject', fn (Builder $s) => $s->where('code', 'like', "%{$search}%")->orWhere('name', 'like', "%{$search}%"))))
                    ->sortable(query: fn (Builder $query, string $direction) => $query->orderBy(
                        Subject::select('code')->whereColumn('subjects.id', 'courses.subject_id'), $direction)),
                TextColumn::make('classroom_labels')->label('ชั้นเรียน')
                    ->state(fn (Course $record) => $record->classrooms->pluck('label')->all())
                    ->badge()
                    ->color('gray')
                    ->placeholder('-')
                    ->limitList(2)
                    ->expandableLimitedList(),
                TextColumn::make('owner.name')->label('ครูผู้สอน')
                    ->description(fn (Course $record) => $record->owner?->email)
                    ->wrap()
                    ->searchable(['name', 'email'])
                    ->sortable(),
                TextColumn::make('enrollments_count')->label('นักเรียน')->suffix(' คน')->alignCenter(),
                TextColumn::make('status')->label('สถานะ')->badge()
                    ->formatStateUsing(fn (string $state) => self::STATUSES[$state] ?? $state)
                    ->color(fn (string $state) => match ($state) { 'published' => 'success', 'draft' => 'warning', default => 'gray' }),
            ])
            ->defaultSort('subject_id')
            ->filters([
                SelectFilter::make('academic_term_id')->label('ภาคเรียน')
                    ->options(fn () => AcademicTerm::options()->pluck('label', 'id')->all())
                    ->default(fn () => AcademicTerm::current()?->id),
                SelectFilter::make('owner_id')->label('ครูผู้สอน')
                    ->options(fn () => self::teacherOptions()),
                SelectFilter::make('classroom')->label('ชั้นเรียน')
                    ->options(fn () => Classroom::options()->pluck('label', 'id')->all())
                    ->query(fn (Builder $query, array $data) => $data['value']
                        ? $query->whereHas('classrooms', fn ($q) => $q->whereKey($data['value']))
                        : $query),
            ])
            // ปุ่มไอคอนพร้อมคำอธิบายเมื่อชี้ ประหยัดความกว้างกว่าปุ่มข้อความ
            ->recordActions([
                EditAction::make()->label('เปลี่ยนครู/สถานะ')->iconButton()->tooltip('เปลี่ยนครูผู้สอนหรือสถานะ'),
                DeleteAction::make()
                    ->label('ลบ')
                    ->iconButton()
                    ->tooltip('ลบรายวิชา')
                    ->modalHeading(fn (Course $record) => "ลบรายวิชา {$record->subject?->code} {$record->title}")
                    ->modalDescription(self::DELETE_NOTE)
                    ->successNotificationTitle('ลบรายวิชาแล้ว ข้อสอบและผลสอบยังอยู่ในหน้าแบบทดสอบของครู'),
            ])
            ->toolbarActions([
                BulkAction::make('assignTeacher')
                    ->label('เปลี่ยนครูผู้สอนของรายวิชาที่เลือก')
                    ->icon(Heroicon::OutlinedUserGroup)
                    ->schema([self::teacherSelect('owner_id')])
                    ->action(function (Collection $records, array $data) {
                        $records->each(fn (Course $course) => $course->update(['owner_id' => $data['owner_id']]));
                        $teacher = User::find($data['owner_id']);
                        Notification::make()->success()
                            ->title("ให้ {$teacher?->name} สอน {$records->count()} รายวิชาแล้ว")
                            ->send();
                    })
                    ->deselectRecordsAfterCompletion(),
                BulkActionGroup::make([
                    DeleteBulkAction::make()
                        ->label('ลบรายวิชาที่เลือก')
                        ->modalHeading('ลบรายวิชาที่เลือก')
                        ->modalDescription(self::DELETE_NOTE),
                ]),
            ]);
    }

    /**
     * ครูและผู้ดูแล แสดงชื่อพร้อมอีเมลเพื่อแยกคนชื่อซ้ำ
     *
     * @return array<int, string>
     */
    private static function teacherOptions(): array
    {
        return User::orderBy('name')->get(['id', 'name', 'email'])
            ->mapWithKeys(fn (User $u) => [$u->id => "{$u->name} ({$u->email})"])
            ->all();
    }

    private static function teacherSelect(string $field): Select
    {
        return Select::make($field)
            ->label('ครูผู้สอน')
            ->options(fn () => self::teacherOptions())
            ->searchable()
            ->required()
            ->helperText('ครูเห็นและจัดการได้เฉพาะรายวิชาที่ตัวเองสอน ข้อสอบในรายวิชาจะย้ายไปเป็นของครูคนใหม่ด้วย ถ้ายังไม่มีบัญชีครู เพิ่มที่เมนู "ผู้ใช้"');
    }

    public static function canCreate(): bool
    {
        // ครูสร้างรายวิชาจากหน้า "รายวิชา" ของตัวเอง
        return false;
    }

    // ลบได้: แบบทดสอบและผลสอบไม่ได้ผูกกับรายวิชา จึงไม่หายไปด้วย (ลบแค่ course_items, enrollments, classroom_course)
    public static function canDelete(Model $record): bool
    {
        return true;
    }

    public static function canDeleteAny(): bool
    {
        return true;
    }

    public static function getPages(): array
    {
        return ['index' => ManageCourses::route('/')];
    }
}
