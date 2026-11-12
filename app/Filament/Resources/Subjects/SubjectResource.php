<?php

namespace App\Filament\Resources\Subjects;

use App\Filament\Resources\Subjects\Pages\ManageSubjects;
use App\Models\Subject;
use BackedEnum;
use Closure;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

/**
 * วิชาตามหลักสูตร ครูสร้างได้ตอนเปิดรายวิชา ผู้ดูแลแก้ชื่อและหน่วยกิตที่นี่
 */
class SubjectResource extends Resource
{
    protected static ?string $model = Subject::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedBookOpen;

    protected static ?string $modelLabel = 'วิชา';

    protected static ?string $pluralModelLabel = 'วิชา';

    protected static ?int $navigationSort = 2;

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('code')
                ->label('รหัสวิชา')
                ->placeholder('เช่น 20204-2001')
                ->required()
                ->maxLength(30)
                // ตรวจรหัสหลังตัดช่องว่าง ให้ตรงกับค่าที่บันทึกจริง
                ->rule(fn (?Subject $record) => function (string $attribute, mixed $value, Closure $fail) use ($record) {
                    $code = Subject::normalizeCode((string) $value);
                    if (strlen($code) > 20 || ! preg_match('/^[A-Z0-9][A-Z0-9.\-\/]*$/', $code)) {
                        $fail('รหัสวิชาใช้ได้เฉพาะตัวเลข ตัวอักษรอังกฤษ และ . - / ไม่เกิน 20 ตัว');
                    } elseif (Subject::where('code', $code)->when($record, fn ($q) => $q->whereKeyNot($record->id))->exists()) {
                        $fail('มีรหัสวิชานี้แล้ว');
                    }
                })
                ->dehydrateStateUsing(fn (?string $state) => Subject::normalizeCode((string) $state)),
            TextInput::make('name')->label('ชื่อวิชา')->required()->maxLength(255),
            TextInput::make('credits')->label('หน่วยกิต')->numeric()->minValue(0)->maxValue(20)->step(0.5),
            TextInput::make('theory_hours')->label('ชั่วโมงทฤษฎี/สัปดาห์')->integer()->minValue(0)->maxValue(40),
            TextInput::make('practice_hours')->label('ชั่วโมงปฏิบัติ/สัปดาห์')->integer()->minValue(0)->maxValue(40),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('code')->label('รหัสวิชา')->searchable()->sortable(),
                TextColumn::make('name')->label('ชื่อวิชา')->searchable()->sortable(),
                TextColumn::make('credits')->label('หน่วยกิต')->placeholder('-'),
                TextColumn::make('hours')->label('ท-ป')
                    ->state(fn (Subject $record) => $record->theory_hours === null && $record->practice_hours === null
                        ? null : ($record->theory_hours ?? 0).'-'.($record->practice_hours ?? 0))
                    ->placeholder('-'),
                TextColumn::make('courses_count')->label('เปิดสอน')->counts('courses')->suffix(' ครั้ง'),
            ])
            ->defaultSort('code')
            ->recordActions([
                EditAction::make(),
                DeleteAction::make()->visible(fn (Subject $record) => static::canDelete($record)),
            ]);
    }

    public static function canDelete(Model $record): bool
    {
        return ! $record->courses()->exists();
    }

    public static function getPages(): array
    {
        return ['index' => ManageSubjects::route('/')];
    }
}
