<?php

namespace App\Filament\Resources\Students;

use App\Filament\Resources\Students\Pages\ManageStudents;
use App\Models\Classroom;
use App\Models\Student;
use BackedEnum;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Filters\SelectFilter;
use Filament\Tables\Table;

/**
 * บัญชีนักเรียน: แก้ข้อมูล ย้ายชั้น ตั้งรหัสผ่านใหม่ให้คนที่ลืม และลบบัญชีที่สมัครผิด
 * ลบบัญชีแล้ว ผลสอบเดิมยังอยู่ (student_id ของผู้เข้าสอบจะว่าง)
 */
class StudentResource extends Resource
{
    protected static ?string $model = Student::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedAcademicCap;

    protected static ?string $modelLabel = 'นักเรียน';

    protected static ?string $pluralModelLabel = 'นักเรียน';

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('student_number')
                ->label('เลขประจำตัว')
                ->required()
                ->regex('/^[0-9]{11,20}$/')
                ->unique(ignoreRecord: true),
            TextInput::make('first_name')->label('ชื่อ')->required()->maxLength(100),
            TextInput::make('last_name')->label('นามสกุล')->required()->maxLength(100),
            Select::make('classroom_id')
                ->label('ชั้นเรียน')
                ->relationship('classroom', 'name', fn ($query) => $query->orderBy('name')->orderByRaw('LENGTH(room)')->orderBy('room'))
                ->getOptionLabelFromRecordUsing(fn (Classroom $record) => $record->label)
                ->searchable(['name', 'room'])
                ->preload()
                ->required(),
            TextInput::make('password')
                ->label('รหัสผ่าน')
                ->password()
                ->revealable()
                ->minLength(8)
                ->dehydrated(fn (?string $state) => filled($state))
                ->helperText(fn (string $operation) => $operation === 'edit'
                    ? 'กรอกเพื่อตั้งรหัสผ่านใหม่ให้นักเรียน ปล่อยว่างถ้าไม่เปลี่ยน'
                    : 'ปล่อยว่างได้ นักเรียนตั้งเองที่หน้าสมัครโดยกรอกชื่อ-นามสกุลให้ตรง'),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('student_number')->label('เลขประจำตัว')->searchable()->sortable(),
                TextColumn::make('first_name')->label('ชื่อ')->searchable(),
                TextColumn::make('last_name')->label('นามสกุล')->searchable(),
                TextColumn::make('classroom.name')->label('ชั้น')->sortable()
                    ->formatStateUsing(fn (Student $record) => $record->classroom?->label),
                \Filament\Tables\Columns\IconColumn::make('has_password')->label('ตั้งรหัสผ่านแล้ว')
                    ->state(fn (Student $record) => $record->password !== null)->boolean(),
                TextColumn::make('created_at')->label('สร้างเมื่อ')->dateTime()->sortable(),
            ])
            ->defaultSort('student_number')
            ->filters([
                SelectFilter::make('classroom_id')->label('ชั้น')
                    ->relationship('classroom', 'name', fn ($query) => $query->orderBy('name')->orderByRaw('LENGTH(room)')->orderBy('room'))
                    ->getOptionLabelFromRecordUsing(fn (Classroom $record) => $record->label),
            ])
            ->recordActions([
                EditAction::make(),
                DeleteAction::make(),
            ]);
    }

    public static function getPages(): array
    {
        return [
            'index' => ManageStudents::route('/'),
        ];
    }
}
