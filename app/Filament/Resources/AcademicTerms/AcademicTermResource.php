<?php

namespace App\Filament\Resources\AcademicTerms;

use App\Filament\Resources\AcademicTerms\Pages\ManageAcademicTerms;
use App\Models\AcademicTerm;
use BackedEnum;
use Filament\Actions\DeleteAction;
use Filament\Actions\EditAction;
use Filament\Forms\Components\DatePicker;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Forms\Components\Toggle;
use Filament\Resources\Resource;
use Filament\Schemas\Components\Utilities\Get;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\IconColumn;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Validation\Rules\Unique;

class AcademicTermResource extends Resource
{
    protected static ?string $model = AcademicTerm::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedCalendarDays;

    protected static ?string $modelLabel = 'ภาคเรียน';

    protected static ?string $pluralModelLabel = 'ภาคเรียน';

    protected static ?int $navigationSort = 1;

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('year')
                ->label('ปีการศึกษา (พ.ศ.)')
                ->numeric()
                ->required()
                ->minValue(2500)
                ->maxValue(2700)
                ->default(fn () => now()->year + 543)
                ->unique(ignoreRecord: true, modifyRuleUsing: fn (Unique $rule, Get $get) => $rule->where('semester', $get('semester')))
                ->validationMessages(['unique' => 'มีภาคเรียนนี้แล้ว']),
            Select::make('semester')
                ->label('ภาคเรียน')
                ->options(AcademicTerm::SEMESTERS)
                ->required(),
            DatePicker::make('starts_on')->label('วันเปิดภาค'),
            DatePicker::make('ends_on')->label('วันปิดภาค')->afterOrEqual('starts_on'),
            Toggle::make('is_current')
                ->label('เป็นภาคเรียนปัจจุบัน')
                ->helperText('ครูสร้างรายวิชาใหม่ในภาคนี้เป็นค่าเริ่มต้น เลือกได้ภาคเดียว'),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('label')->label('ภาคเรียน'),
                TextColumn::make('starts_on')->label('เปิดภาค')->date('j M Y')->placeholder('-'),
                TextColumn::make('ends_on')->label('ปิดภาค')->date('j M Y')->placeholder('-'),
                IconColumn::make('is_current')->label('ปัจจุบัน')->boolean(),
                TextColumn::make('courses_count')->label('รายวิชา')->counts('courses'),
            ])
            ->defaultSort(fn ($query) => $query->orderByDesc('year')->orderByDesc('semester'))
            ->recordActions([
                EditAction::make(),
                // ลบได้เฉพาะภาคที่ยังไม่มีรายวิชา
                DeleteAction::make()->visible(fn (AcademicTerm $record) => static::canDelete($record)),
            ]);
    }

    public static function canDelete(Model $record): bool
    {
        return ! $record->courses()->exists();
    }

    public static function getPages(): array
    {
        return ['index' => ManageAcademicTerms::route('/')];
    }
}
