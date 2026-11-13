<?php

namespace App\Filament\Resources\Courses;

use App\Filament\Resources\Courses\Pages\ManageCourses;
use App\Models\AcademicTerm;
use App\Models\Classroom;
use App\Models\Course;
use App\Models\User;
use BackedEnum;
use Filament\Actions\BulkAction;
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
    private const STATUSES = ['draft' => 'ฉบับร่าง', 'published' => 'เปิดเรียน', 'archived' => 'จบภาคแล้ว'];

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
            ->columns([
                TextColumn::make('subject.code')->label('รหัสวิชา')->searchable()->sortable(),
                TextColumn::make('title')->label('รายวิชา')->searchable()->wrap(),
                TextColumn::make('term.year')->label('ภาคเรียน')->formatStateUsing(fn (Course $record) => $record->term?->label),
                TextColumn::make('classrooms.name')->label('ชั้นเรียน')
                    ->formatStateUsing(fn (Course $record) => $record->classrooms->pluck('label')->join(', ') ?: '-'),
                TextColumn::make('owner.name')->label('ครูผู้สอน')
                    ->description(fn (Course $record) => $record->owner?->email)
                    ->searchable(['name', 'email'])
                    ->sortable(),
                TextColumn::make('enrollments_count')->label('นักเรียน')->suffix(' คน'),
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
            ->recordActions([EditAction::make()->label('เปลี่ยนครู/สถานะ')])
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

    public static function canDelete(Model $record): bool
    {
        return false;
    }

    public static function canDeleteAny(): bool
    {
        return false;
    }

    public static function getPages(): array
    {
        return ['index' => ManageCourses::route('/')];
    }
}
