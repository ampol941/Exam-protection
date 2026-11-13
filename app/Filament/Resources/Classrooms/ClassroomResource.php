<?php

namespace App\Filament\Resources\Classrooms;

use App\Filament\Resources\Classrooms\Pages\ManageClassrooms;
use App\Models\Classroom;
use BackedEnum;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\Rules\Unique;

class ClassroomResource extends Resource
{
    protected static ?string $model = Classroom::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedRectangleGroup;

    protected static ?string $modelLabel = 'ชั้นเรียน';

    protected static ?string $pluralModelLabel = 'ชั้นเรียน';

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('name')
                ->label('ชั้นเรียน')
                ->placeholder('เช่น ชอธ. หรือ ม.3')
                ->required()
                ->maxLength(100)
                ->unique(ignoreRecord: true, modifyRuleUsing: fn (Unique $rule, Get $get) => $rule
                    ->where('room', Classroom::normalizeName((string) $get('room'))))
                ->validationMessages(['unique' => 'มีชั้นเรียนและห้องนี้แล้ว'])
                ->dehydrateStateUsing(fn (?string $state) => Classroom::normalizeName((string) $state)),
            TextInput::make('room')
                ->label('ห้อง')
                ->placeholder('เช่น 3/1')
                ->maxLength(20)
                ->helperText('ปล่อยว่างได้ถ้าชั้นนี้ไม่แบ่งห้อง')
                ->dehydrateStateUsing(fn (?string $state) => Classroom::normalizeName((string) $state)),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('name')->label('ชั้นเรียน')->searchable()->sortable(),
                TextColumn::make('room')->label('ห้อง')->searchable()->sortable()->placeholder('-'),
                TextColumn::make('students_count')->label('นักเรียน')->counts('students')->sortable(),
                TextColumn::make('forms_count')->label('แบบทดสอบ')->counts('forms'),
            ])
            ->defaultSort(fn ($query) => $query->orderBy('name')->orderByRaw('LENGTH(room)')->orderBy('room'))
            ->recordActions([
                EditAction::make(),
                // ลบได้เฉพาะชั้นที่ไม่มีนักเรียน ต้องย้ายนักเรียนไปชั้นอื่นก่อน
                DeleteAction::make()->visible(fn (Classroom $record) => static::canDelete($record)),
            ]);
    }

    public static function canDelete(Model $record): bool
    {
        return ! $record->students()->exists();
    }

    public static function getPages(): array
    {
        return [
            'index' => ManageClassrooms::route('/'),
        ];
    }
}
