@php
    $labels = [
        'create' => ['เพิ่มใหม่', 'success'],
        'update' => ['อัปเดต', 'info'],
        'same' => ['ไม่เปลี่ยน', 'gray'],
        'skip' => ['ข้าม (มีอยู่แล้ว)', 'gray'],
        'error' => ['ผิด', 'danger'],
    ];
    $cell = 'padding: .5rem .75rem; border-bottom: 1px solid rgba(0,0,0,.08); vertical-align: top; text-align: left;';
@endphp

<x-filament-panels::page>
    <x-filament::section>
        <form wire:submit="check">
            {{ $this->form }}

            <div style="margin-top: 1.5rem; display: flex; gap: .75rem;">
                <x-filament::button type="submit" icon="heroicon-o-magnifying-glass" wire:target="check, data.file">
                    ตรวจไฟล์ (ยังไม่บันทึก)
                </x-filament::button>
            </div>
        </form>
    </x-filament::section>

    @if ($preview)
        <x-filament::section>
            <x-slot name="heading">ผลการตรวจ {{ number_format($preview['total']) }} แถว</x-slot>

            <div style="display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: 1rem;">
                @foreach ($labels as $action => [$label, $color])
                    @if ($preview['counts'][$action] > 0)
                        <x-filament::badge :color="$color">{{ $label }} {{ number_format($preview['counts'][$action]) }}</x-filament::badge>
                    @endif
                @endforeach
            </div>

            @if ($preview['new_classrooms'])
                <p style="margin-bottom: 1rem;">
                    จะสร้างชั้นเรียนใหม่ {{ count($preview['new_classrooms']) }} ชั้น:
                    <strong>{{ implode(', ', $preview['new_classrooms']) }}</strong>
                </p>
            @endif

            @if ($preview['counts']['error'] > 0)
                <p style="margin-bottom: 1rem; color: rgb(220 38 38);">
                    แถวที่ผิดจะถูกข้าม แก้ในไฟล์แล้วอัปโหลดใหม่ได้ (นำเข้าซ้ำได้ แถวที่มีอยู่แล้วจะไม่ถูกสร้างซ้ำ)
                </p>
            @endif

            <div style="overflow-x: auto; max-height: 60vh; overflow-y: auto;">
                <table style="width: 100%; border-collapse: collapse; font-size: .875rem;">
                    <thead>
                        <tr>
                            <th style="{{ $cell }}">แถว</th>
                            @if ($preview['type'] === 'students')
                                <th style="{{ $cell }}">เลขประจำตัว</th>
                                <th style="{{ $cell }}">ชื่อ-นามสกุล</th>
                                <th style="{{ $cell }}">ชั้น/ห้อง</th>
                            @else
                                <th style="{{ $cell }}">รหัสวิชา</th>
                                <th style="{{ $cell }}">ชื่อวิชา</th>
                                <th style="{{ $cell }}">ท-ป-น</th>
                            @endif
                            <th style="{{ $cell }}">ผล</th>
                            <th style="{{ $cell }}">รายละเอียด</th>
                        </tr>
                    </thead>
                    <tbody>
                        @foreach ($preview['rows'] as $row)
                            <tr wire:key="row-{{ $row['line'] }}">
                                <td style="{{ $cell }}">{{ $row['line'] }}</td>
                                @if ($preview['type'] === 'students')
                                    <td style="{{ $cell }}">{{ $row['student_number'] }}</td>
                                    <td style="{{ $cell }}">{{ $row['first_name'] }} {{ $row['last_name'] }}</td>
                                    <td style="{{ $cell }}">{{ $row['classroom'] }}</td>
                                @else
                                    <td style="{{ $cell }}">{{ $row['code'] }}</td>
                                    <td style="{{ $cell }}">{{ $row['name'] }}</td>
                                    <td style="{{ $cell }}">{{ $row['detail'] }}</td>
                                @endif
                                <td style="{{ $cell }}">
                                    <x-filament::badge :color="$labels[$row['action']][1]">{{ $labels[$row['action']][0] }}</x-filament::badge>
                                </td>
                                <td style="{{ $cell }}">{{ implode(' • ', $row['messages']) }}</td>
                            </tr>
                        @endforeach
                    </tbody>
                </table>
            </div>
            @if ($preview['total'] > count($preview['rows']))
                <p style="margin-top: .75rem; opacity: .7;">แสดง {{ count($preview['rows']) }} แถวแรก (แถวที่ผิดแสดงก่อน)</p>
            @endif

            <div style="margin-top: 1.5rem; display: flex; gap: .75rem; flex-wrap: wrap;">
                @if ($preview['counts']['create'] + $preview['counts']['update'] > 0)
                    <x-filament::button color="primary" icon="heroicon-o-arrow-down-on-square" wire:click="import" wire:target="import"
                        wire:confirm="นำเข้า {{ $preview['counts']['create'] }} รายการใหม่ และอัปเดต {{ $preview['counts']['update'] }} รายการ?">
                        นำเข้า {{ number_format($preview['counts']['create'] + $preview['counts']['update']) }} รายการ
                    </x-filament::button>
                @else
                    <p>ไม่มีรายการที่ต้องนำเข้า</p>
                @endif
            </div>
        </x-filament::section>
    @endif
</x-filament-panels::page>
