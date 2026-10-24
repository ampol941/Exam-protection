<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Validation Language Lines (Thai)
    |--------------------------------------------------------------------------
    */

    'accepted' => ':attribute ต้องยอมรับก่อน',
    'accepted_if' => ':attribute ต้องยอมรับเมื่อ :other คือ :value',
    'active_url' => ':attribute ต้องเป็นลิงก์ (URL) ที่ถูกต้อง',
    'after' => ':attribute ต้องเป็นวันที่หลังจาก :date',
    'after_or_equal' => ':attribute ต้องเป็นวันที่หลังหรือเท่ากับ :date',
    'alpha' => ':attribute ต้องมีเฉพาะตัวอักษรเท่านั้น',
    'alpha_dash' => ':attribute ต้องมีเฉพาะ ตัวอักษร ตัวเลข - และ _ เท่านั้น',
    'alpha_num' => ':attribute ต้องมีเฉพาะตัวอักษรและตัวเลข',
    'any_of' => ':attribute ไม่ถูกต้อง',
    'array' => ':attribute ต้องเป็นรายการ (array)',
    'ascii' => ':attribute ต้องเป็นตัวอักษรแบบ ASCII เท่านั้น',
    'before' => ':attribute ต้องเป็นวันที่ก่อน :date',
    'before_or_equal' => ':attribute ต้องเป็นวันที่ก่อนหรือเท่ากับ :date',

    'between' => [
        'array' => ':attribute ต้องมีจำนวนระหว่าง :min ถึง :max รายการ',
        'file' => ':attribute ต้องมีขนาดระหว่าง :min ถึง :max KB',
        'numeric' => ':attribute ต้องมีค่าระหว่าง :min ถึง :max',
        'string' => ':attribute ต้องมีความยาวระหว่าง :min ถึง :max ตัวอักษร',
    ],

    'boolean' => ':attribute ต้องเป็น true หรือ false',
    'can' => ':attribute มีค่าที่ไม่ได้รับอนุญาต',
    'confirmed' => 'การยืนยัน :attribute ไม่ตรงกัน',
    'contains' => ':attribute ขาดค่าที่จำเป็นบางอย่าง',
    'current_password' => 'รหัสผ่านไม่ถูกต้อง',

    'date' => ':attribute ต้องเป็นวันที่ถูกต้อง',
    'date_equals' => ':attribute ต้องเป็นวันที่เท่ากับ :date',
    'date_format' => ':attribute ต้องอยู่ในรูปแบบ :format',
    'decimal' => ':attribute ต้องมีทศนิยม :decimal ตำแหน่ง',
    'declined' => ':attribute ต้องปฏิเสธ (declined)',
    'declined_if' => ':attribute ต้องปฏิเสธเมื่อ :other เป็น :value',

    'different' => ':attribute และ :other ต้องไม่เหมือนกัน',
    'digits' => ':attribute ต้องมีจำนวน :digits หลัก',
    'digits_between' => ':attribute ต้องมีจำนวนหลักระหว่าง :min ถึง :max',
    'dimensions' => ':attribute มีขนาดรูปภาพไม่ถูกต้อง',
    'distinct' => ':attribute มีค่าซ้ำกัน',
    'doesnt_contain' => ':attribute ต้องไม่มีค่าเหล่านี้: :values',
    'doesnt_end_with' => ':attribute ต้องไม่ลงท้ายด้วย: :values',
    'doesnt_start_with' => ':attribute ต้องไม่ขึ้นต้นด้วย: :values',

    'email' => ':attribute ต้องเป็นอีเมลที่ถูกต้อง',
    'ends_with' => ':attribute ต้องลงท้ายด้วย: :values',

    'enum' => ':attribute ที่เลือกไม่ถูกต้อง',
    'exists' => ':attributeนี้ ไม่มีอยู่ในระบบ',

    'extensions' => ':attribute ต้องเป็นไฟล์ประเภท: :values',
    'file' => ':attribute ต้องเป็นไฟล์',
    'filled' => ':attribute ต้องมีค่า',

    'gt' => [
        'array' => ':attribute ต้องมีมากกว่า :value รายการ',
        'file' => ':attribute ต้องมีขนาดมากกว่า :value KB',
        'numeric' => ':attribute ต้องมากกว่า :value',
        'string' => ':attribute ต้องยาวมากกว่า :value ตัวอักษร',
    ],
    'gte' => [
        'array' => ':attribute ต้องมีอย่างน้อย :value รายการ',
        'file' => ':attribute ต้องมีขนาดไม่ต่ำกว่า :value KB',
        'numeric' => ':attribute ต้องมากกว่าหรือเท่ากับ :value',
        'string' => ':attribute ต้องยาวไม่ต่ำกว่า :value ตัวอักษร',
    ],

    'hex_color' => ':attribute ต้องเป็นรหัสสี Hex ที่ถูกต้อง',
    'image' => ':attribute ต้องเป็นไฟล์รูปภาพ',

    'in' => ':attribute ที่เลือกไม่ถูกต้อง',
    'in_array' => ':attribute ไม่มีอยู่ใน :other',
    'in_array_keys' => ':attribute ต้องมี key หนึ่งในนี้: :values',

    'integer' => ':attribute ต้องเป็นเลขจำนวนเต็ม',
    'ip' => ':attribute ต้องเป็น IP address ที่ถูกต้อง',
    'ipv4' => ':attribute ต้องเป็น IPv4',
    'ipv6' => ':attribute ต้องเป็น IPv6',

    'json' => ':attribute ต้องเป็น JSON ที่ถูกต้อง',
    'list' => ':attribute ต้องเป็นรายการ (list)',

    'lowercase' => ':attribute ต้องเป็นตัวพิมพ์เล็ก',

    'lt' => [
        'array' => ':attribute ต้องมีน้อยกว่า :value รายการ',
        'file' => ':attribute ต้องมีขนาดน้อยกว่า :value KB',
        'numeric' => ':attribute ต้องน้อยกว่า :value',
        'string' => ':attribute ต้องสั้นกว่า :value ตัวอักษร',
    ],
    'lte' => [
        'array' => ':attribute ต้องมีไม่เกิน :value รายการ',
        'file' => ':attribute ต้องมีขนาดไม่เกิน :value KB',
        'numeric' => ':attribute ต้องน้อยกว่าหรือเท่ากับ :value',
        'string' => ':attribute ต้องไม่ยาวเกิน :value ตัวอักษร',
    ],

    'mac_address' => ':attribute ต้องเป็น MAC address ที่ถูกต้อง',

    'max' => [
        'array' => ':attribute ต้องมีไม่เกิน :max รายการ',
        'file' => ':attribute ต้องมีขนาดไม่เกิน :max KB',
        'numeric' => ':attribute ต้องไม่มากกว่า :max',
        'string' => ':attribute ต้องไม่ยาวเกิน :max ตัวอักษร',
    ],
    'max_digits' => ':attribute ต้องมีไม่เกิน :max หลัก',

    'mimes' => ':attribute ต้องเป็นไฟล์ประเภท: :values',
    'mimetypes' => ':attribute ต้องเป็นไฟล์ประเภท: :values',

    'min' => [
        'array' => ':attribute ต้องมีอย่างน้อย :min รายการ',
        'file' => ':attribute ต้องมีขนาดอย่างน้อย :min KB',
        'numeric' => ':attribute ต้องไม่น้อยกว่า :min',
        'string' => ':attribute ต้องมีอย่างน้อย :min ตัวอักษร',
    ],
    'min_digits' => ':attribute ต้องมีอย่างน้อย :min หลัก',

    'missing' => ':attribute ต้องไม่มีค่า',
    'missing_if' => ':attribute ต้องไม่มีเมื่อ :other เป็น :value',
    'missing_unless' => ':attribute ต้องไม่มี เว้นแต่ :other เป็น :value',
    'missing_with' => ':attribute ต้องไม่มีเมื่อ :values มีอยู่',
    'missing_with_all' => ':attribute ต้องไม่มีเมื่อ :values มีอยู่ทั้งหมด',

    'multiple_of' => ':attribute ต้องหารลงตัวด้วย :value',

    'not_in' => ':attribute ที่เลือกไม่ถูกต้อง',
    'not_regex' => 'รูปแบบของ :attribute ไม่ถูกต้อง',

    'numeric' => ':attribute ต้องเป็นตัวเลข',

    'password' => [
        'letters' => ':attribute ต้องมีตัวอักษรอย่างน้อย 1 ตัว',
        'mixed' => ':attribute ต้องมีทั้งตัวพิมพ์ใหญ่และตัวพิมพ์เล็ก',
        'numbers' => ':attribute ต้องมีตัวเลขอย่างน้อย 1 ตัว',
        'symbols' => ':attribute ต้องมีสัญลักษณ์อย่างน้อย 1 ตัว',
        'uncompromised' => ':attribute นี้เคยหลุดในเหตุการณ์ข้อมูลรั่วไหล กรุณาตั้งใหม่',
    ],

    'present' => ':attribute ต้องถูกส่งมาด้วย',
    'present_if' => ':attribute ต้องมีเมื่อ :other เป็น :value',
    'present_unless' => ':attribute ต้องมี เว้นแต่ :other เป็น :value',
    'present_with' => ':attribute ต้องมีเมื่อ :values ถูกระบุ',
    'present_with_all' => ':attribute ต้องมีเมื่อ :values ถูกระบุทั้งหมด',

    'prohibited' => 'ไม่อนุญาตให้มีค่า :attribute',
    'prohibited_if' => 'ไม่อนุญาตให้มี :attribute เมื่อ :other เป็น :value',
    'prohibited_unless' => 'ไม่อนุญาตให้มี :attribute เว้นแต่ :other เป็นหนึ่งใน :values',
    'prohibited_if_accepted' => ':attribute ไม่อนุญาตเมื่อ :other ถูกยอมรับ',
    'prohibited_if_declined' => ':attribute ไม่อนุญาตเมื่อ :other ถูกปฏิเสธ',

    'prohibits' => ':attribute ไม่อนุญาตให้ :other ถูกส่งมาด้วย',

    'regex' => 'รูปแบบ :attribute ไม่ถูกต้อง',

    'required' => 'จำเป็นต้องกรอก :attribute',
    'required_array_keys' => ':attribute จำเป็นต้องมีค่าเหล่านี้: :values',
    'required_if' => 'จำเป็นต้องกรอก :attribute',
    'required_unless' => 'จำเป็นต้องกรอก :attribute เว้นแต่ :other อยู่ใน :values',
    'required_with' => 'จำเป็นต้องกรอก :attribute เมื่อ :values ถูกระบุ',
    'required_with_all' => ':attribute ต้องไม่ว่างเมื่อ :values ถูกระบุทั้งหมด',
    'required_without' => ':attribute ต้องไม่ว่างเมื่อ :values ไม่ถูกระบุ',
    'required_without_all' => ':attribute ต้องไม่ว่างเมื่อไม่มี :values ใดถูกระบุ',

    'same' => ':attribute ต้องตรงกับ :other',

    'size' => [
        'array' => ':attribute ต้องมีจำนวน :size รายการ',
        'file' => ':attribute ต้องมีขนาด :size KB',
        'numeric' => ':attribute ต้องเท่ากับ :size',
        'string' => ':attribute ต้องยาว :size ตัวอักษร',
    ],

    'starts_with' => ':attribute ต้องขึ้นต้นด้วย: :values',

    'string' => ':attribute ต้องเป็นข้อความ',
    'timezone' => ':attribute ต้องเป็น timezone ที่ถูกต้อง',

    'unique' => ':attribute นี้มีคนใช้แล้ว',
    'uploaded' => 'อัปโหลด :attribute ไม่สำเร็จ',

    'uppercase' => ':attribute ต้องเป็นตัวพิมพ์ใหญ่ทั้งหมด',
    'url' => ':attribute ต้องเป็นลิงก์ (URL) ที่ถูกต้อง',

    'ulid' => ':attribute ต้องเป็น ULID ที่ถูกต้อง',
    'uuid' => ':attribute ต้องเป็น UUID ที่ถูกต้อง',


    /*
    |--------------------------------------------------------------------------
    | Custom attributes (แปลงชื่อ field ให้เป็นไทยสวยงาม)
    |--------------------------------------------------------------------------
    */
    'attributes' => [
        'title' => 'ชื่อแบบฟอร์ม',
        'email' => 'อีเมล',
        'password' => 'รหัสผ่าน',
        'name' => 'ชื่อ',
        'number' => 'รหัสประจำตัวนักเรียน',
        'room' => 'ห้อง',
        'description' => 'คำอธิบาย',
        'questions' => 'คำถาม',
        'questions.*.text' => 'ข้อความคำถาม',
        'questions.*.point' => 'คะแนน',
        'questions.*.choices' => 'ตัวเลือก',
        'questions.*.choices.*.text' => 'ข้อความตัวเลือก',
    ],

];
