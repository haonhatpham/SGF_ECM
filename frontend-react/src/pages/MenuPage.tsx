// Temporary customer menu mockup (static data) — will be replaced by the real
// menu feature (categories, dishes, cart) in a later phase.
interface Dish {
  id: number;
  name: string;
  desc: string;
  price: number;
  emoji: string;
}

const CATEGORIES = ['Tất cả', 'Cơm', 'Mì', 'Đồ uống', 'Tráng miệng'];

const DISHES: Dish[] = [
  { id: 1, name: 'Cơm gà xối mỡ', desc: 'Cơm trắng, gà chiên giòn, rau', price: 55000, emoji: '🍗' },
  { id: 2, name: 'Mì xào bò', desc: 'Mì trứng, bò mềm, rau cải', price: 60000, emoji: '🍜' },
  { id: 3, name: 'Phở bò tái', desc: 'Bánh phở, bò tái, nước dùng', price: 65000, emoji: '🍲' },
  { id: 4, name: 'Trà đào cam sả', desc: 'Trà đào, cam tươi, sả', price: 35000, emoji: '🧋' },
  { id: 5, name: 'Cà phê sữa đá', desc: 'Cà phê phin, sữa đặc', price: 30000, emoji: '☕' },
  { id: 6, name: 'Bánh flan', desc: 'Flan trứng, caramel', price: 20000, emoji: '🍮' },
];

const fmtVnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

export default function MenuPage() {
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Thực đơn</h1>
        <p className="text-sm text-gray-500">Chọn món và thêm vào giỏ để đặt</p>
      </div>

      {/* Category chips */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {CATEGORIES.map((c, i) => (
          <button
            key={c}
            className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium ${
              i === 0 ? 'bg-blue-600 text-white' : 'bg-white text-gray-600 ring-1 ring-gray-200 hover:bg-gray-50'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {/* Dish grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {DISHES.map((d) => (
          <div key={d.id} className="flex gap-3 rounded-lg border border-gray-200 bg-white p-3 shadow-sm">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-gray-100 text-3xl">
              {d.emoji}
            </div>
            <div className="flex flex-1 flex-col">
              <h3 className="font-medium text-gray-900">{d.name}</h3>
              <p className="text-xs text-gray-500">{d.desc}</p>
              <div className="mt-auto flex items-center justify-between pt-2">
                <span className="font-semibold text-gray-900">{fmtVnd(d.price)}</span>
                <button className="rounded-md bg-blue-600 px-3 py-1 text-sm font-medium text-white hover:bg-blue-700">
                  + Thêm
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <p className="text-xs text-gray-400">(Màn hình tạm — dữ liệu mẫu, sẽ thay bằng feature thật ở phase sau)</p>
    </div>
  );
}
