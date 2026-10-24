const illustrations = {
  503: (
    <svg viewBox="0 0 500 400" className="w-full h-auto max-w-md">
      <defs>
        <linearGradient id="grad503" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f97316" />
          <stop offset="100%" stopColor="#ea580c" />
        </linearGradient>
      </defs>
      <circle cx="250" cy="180" r="120" fill="#fff7ed" />
      <rect x="180" y="140" width="140" height="100" rx="8" fill="url(#grad503)" />
      <circle cx="210" cy="170" r="8" fill="#fff" opacity="0.8" />
      <circle cx="250" cy="170" r="8" fill="#fff" opacity="0.8" />
      <circle cx="290" cy="170" r="8" fill="#fff" opacity="0.8" />
      <rect x="200" y="200" width="100" height="6" rx="3" fill="#fff" opacity="0.6" />
      <rect x="210" y="215" width="80" height="6" rx="3" fill="#fff" opacity="0.4" />
      <rect x="160" y="280" width="180" height="12" rx="6" fill="#fed7aa" />
      <rect x="160" y="280" width="90" height="12" rx="6" fill="#f97316" />
      <text x="250" y="330" textAnchor="middle" fill="#9a3412" fontSize="14" fontWeight="600">กำลังปรับปรุง...</text>
      <circle cx="100" cy="100" r="20" fill="#ffedd5" />
      <circle cx="400" cy="280" r="30" fill="#ffedd5" />
    </svg>
  ),
  500: (
    <svg viewBox="0 0 500 400" className="w-full h-auto max-w-md">
      <defs>
        <linearGradient id="grad500" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#dc2626" />
        </linearGradient>
      </defs>
      <circle cx="250" cy="180" r="120" fill="#fef2f2" />
      <rect x="180" y="120" width="140" height="100" rx="10" fill="#fecaca" stroke="#ef4444" strokeWidth="3" />
      <path d="M200 150 L220 170 M220 150 L200 170" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
      <path d="M280 150 L300 170 M300 150 L280 170" stroke="#ef4444" strokeWidth="4" strokeLinecap="round" />
      <path d="M220 200 Q250 180 280 200" stroke="#ef4444" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M250 250 L260 280 L250 270 L240 280 Z" fill="url(#grad500)" />
      <circle cx="120" cy="80" r="8" fill="#fecaca" />
      <circle cx="380" cy="300" r="12" fill="#fecaca" />
    </svg>
  ),
  404: (
    <svg viewBox="0 0 500 400" className="w-full h-auto max-w-md">
      <defs>
        <linearGradient id="grad404" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#8b5cf6" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
      </defs>
      <circle cx="250" cy="200" r="130" fill="#f5f3ff" />
      <circle cx="250" cy="180" r="60" fill="url(#grad404)" />
      <circle cx="230" cy="165" r="8" fill="#fff" />
      <circle cx="270" cy="165" r="8" fill="#fff" />
      <circle cx="232" cy="167" r="3" fill="#1f2937" />
      <circle cx="272" cy="167" r="3" fill="#1f2937" />
      <ellipse cx="250" cy="195" rx="15" ry="10" fill="#fff" opacity="0.8" />
      <path d="M160 280 Q170 260 180 280 Q190 300 200 280 Q210 260 220 280" stroke="#c4b5fd" strokeWidth="3" fill="none" />
      <path d="M280 280 Q290 260 300 280 Q310 300 320 280 Q330 260 340 280" stroke="#c4b5fd" strokeWidth="3" fill="none" />
      <text x="250" y="340" textAnchor="middle" fill="#6d28d9" fontSize="16" fontWeight="bold">?</text>
      <circle cx="100" cy="120" r="15" fill="#ede9fe" />
      <circle cx="400" cy="280" r="20" fill="#ede9fe" />
    </svg>
  ),
  403: (
    <svg viewBox="0 0 500 400" className="w-full h-auto max-w-md">
      <defs>
        <linearGradient id="grad403" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#f59e0b" />
          <stop offset="100%" stopColor="#d97706" />
        </linearGradient>
      </defs>
      <circle cx="250" cy="200" r="120" fill="#fffbeb" />
      <rect x="210" y="130" width="80" height="100" rx="10" fill="url(#grad403)" />
      <circle cx="250" cy="200" r="15" fill="#fef3c7" />
      <rect x="247" y="200" width="6" height="20" rx="3" fill="#92400e" />
      <circle cx="250" cy="100" r="25" fill="#fef3c7" stroke="#f59e0b" strokeWidth="3" />
      <rect x="247" y="85" width="6" height="20" rx="3" fill="#f59e0b" />
      <circle cx="250" cy="115" r="4" fill="#f59e0b" />
      <path d="M140 260 L160 240 L180 260" stroke="#fcd34d" strokeWidth="4" fill="none" strokeLinecap="round" />
      <path d="M320 260 L340 240 L360 260" stroke="#fcd34d" strokeWidth="4" fill="none" strokeLinecap="round" />
      <circle cx="100" cy="150" r="12" fill="#fef3c7" />
      <circle cx="400" cy="250" r="18" fill="#fef3c7" />
    </svg>
  ),
};

const errorData = {
  503: {
    title: '503: บริการไม่พร้อมใช้งาน',
    description: 'ขออภัย เรากำลังทำการปรับปรุงระบบ กรุณากลับมาใหม่ในภายหลัง',
    bgGradient: 'from-orange-50 to-amber-50',
    textColor: 'text-orange-600',
    buttonBg: 'bg-orange-500 hover:bg-orange-600',
    iconBg: 'bg-orange-100',
    dotBg: 'bg-orange-500',
  },
  500: {
    title: '500: เซิร์ฟเวอร์ขัดข้อง',
    description: 'อ๊ะ! เกิดข้อผิดพลาดบางอย่างที่เซิร์ฟเวอร์ของเรา กรุณาลองใหม่อีกครั้ง',
    bgGradient: 'from-red-50 to-rose-50',
    textColor: 'text-red-600',
    buttonBg: 'bg-red-500 hover:bg-red-600',
    iconBg: 'bg-red-100',
    dotBg: 'bg-red-500',
  },
  404: {
    title: '404: ไม่พบหน้าที่ค้นหา',
    description: 'ขออภัย ไม่พบหน้าที่คุณกำลังค้นหา อาจถูกย้ายหรือลบไปแล้ว',
    bgGradient: 'from-violet-50 to-purple-50',
    textColor: 'text-violet-600',
    buttonBg: 'bg-violet-500 hover:bg-violet-600',
    iconBg: 'bg-violet-100',
    dotBg: 'bg-violet-500',
  },
  403: {
    title: '403: ไม่มีสิทธิ์เข้าถึง',
    description: 'ขออภัย คุณไม่มีสิทธิ์ในการเข้าถึงหน้านี้',
    bgGradient: 'from-amber-50 to-yellow-50',
    textColor: 'text-amber-600',
    buttonBg: 'bg-amber-500 hover:bg-amber-600',
    iconBg: 'bg-amber-100',
    dotBg: 'bg-amber-500',
  },
};

export default function ErrorPage({ status = 404, message = null }) {
  const error = errorData[status] || errorData[404];
  const illustration = illustrations[status] || illustrations[404];

  return (
    <div className={`min-h-screen bg-gradient-to-br ${error.bgGradient} flex items-center justify-center p-6`}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap');
        .font-prompt { font-family: 'Prompt', sans-serif; }
      `}</style>

      <div className="max-w-lg w-full text-center">

        <div className="mb-8 flex justify-center">
          {illustration}
        </div>


        <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-full ${error.iconBg} mb-6`}>
          <span className={`w-2 h-2 rounded-full ${error.dotBg}`}></span>
          <span className={`font-prompt font-medium ${error.textColor}`}>
            รหัสข้อผิดพลาด {status}
          </span>
        </div>


        <h1 className="font-prompt text-3xl md:text-4xl font-bold text-gray-800 mb-4">
          {error.title}
        </h1>


        <p className="font-prompt text-lg text-gray-600 mb-8 leading-relaxed">
          {message || error.description}
        </p>


        <div className="flex flex-col sm:flex-row gap-4 justify-center">
          <button
            onClick={() => window.history.back()}
            className={`font-prompt px-8 py-3 rounded-xl ${error.buttonBg} text-white font-medium shadow-lg`}
          >
            ← ย้อนกลับ
          </button>
          <button
            onClick={() => window.location.href = '/'}
            className="font-prompt px-8 py-3 rounded-xl bg-white text-gray-700 font-medium shadow-lg border border-gray-200"
          >
            กลับหน้าแรก
          </button>
        </div>


        <p className="font-prompt mt-10 text-sm text-gray-400">
          หากปัญหายังคงอยู่ กรุณาติดต่อ LINE ID: ffken1

        </p>
      </div>
    </div>
  );
}