<?php

namespace App\Filament\Resources\Users;

use App\Filament\Resources\Users\Pages\CreateUser;
use App\Filament\Resources\Users\Pages\EditUser;
use App\Filament\Resources\Users\Pages\ListUsers;
use App\Models\User;
use BackedEnum;
use Filament\Actions\EditAction;
use Filament\Forms\Components\Select;
use Filament\Forms\Components\TextInput;
use Filament\Resources\Resource;
use Filament\Schemas\Schema;
use Filament\Support\Icons\Heroicon;
use Filament\Tables\Columns\TextColumn;
use Filament\Tables\Table;
use Illuminate\Database\Eloquent\Model;

/**
 * จัดการบัญชีอาจารย์ ไม่มีปุ่มลบ เพราะการลบบัญชีจะลบแบบทดสอบและผลสอบทั้งหมดของอาจารย์คนนั้นไปด้วย
 */
class UserResource extends Resource
{
    private const ROLES = ['teacher' => 'อาจารย์', 'admin' => 'ผู้ดูแลระบบ'];

    protected static ?string $model = User::class;

    protected static string|BackedEnum|null $navigationIcon = Heroicon::OutlinedUsers;

    protected static ?string $modelLabel = 'ผู้ใช้';

    protected static ?string $pluralModelLabel = 'ผู้ใช้';

    public static function form(Schema $schema): Schema
    {
        return $schema->components([
            TextInput::make('name')
                ->label('ชื่อ')
                ->required()
                ->maxLength(255),
            TextInput::make('email')
                ->label('อีเมล')
                ->email()
                ->required()
                ->maxLength(255)
                ->unique(ignoreRecord: true),
            Select::make('role')
                ->label('บทบาท')
                ->options(self::ROLES)
                ->default('teacher')
                ->required()
                ->native(false)
                // กันผู้ดูแลลดสิทธิ์ตัวเองจนไม่มีใครเข้าหน้านี้ได้
                ->disabled(fn (?User $record) => $record?->is(auth()->user()) ?? false),
            TextInput::make('password')
                ->label('รหัสผ่าน')
                ->password()
                ->revealable()
                ->minLength(10)
                ->required(fn (string $operation) => $operation === 'create')
                ->dehydrated(fn (?string $state) => filled($state))
                ->helperText(fn (string $operation) => $operation === 'edit' ? 'ปล่อยว่างถ้าไม่ต้องการเปลี่ยน' : null),
        ]);
    }

    public static function table(Table $table): Table
    {
        return $table
            ->columns([
                TextColumn::make('name')->label('ชื่อ')->searchable()->sortable(),
                TextColumn::make('email')->label('อีเมล')->searchable()->sortable(),
                TextColumn::make('role')
                    ->label('บทบาท')
                    ->badge()
                    ->formatStateUsing(fn (?string $state) => self::ROLES[$state] ?? $state),
                TextColumn::make('courses_count')->label('รายวิชาที่สอน')->counts('courses')->suffix(' วิชา'),
                TextColumn::make('created_at')->label('สร้างเมื่อ')->dateTime()->sortable(),
            ])
            ->recordActions([EditAction::make()]);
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
        return [
            'index' => ListUsers::route('/'),
            'create' => CreateUser::route('/create'),
            'edit' => EditUser::route('/{record}/edit'),
        ];
    }
}
