// Temporary operator order-queue mockup (static data) — will be replaced by the
// real order processing feature (scan QR, confirm, update status) in a later phase.
interface Order {
  queue: number;
  type: 'Dine-in' | 'Takeaway';
  items: number;
  total: number;
  status: 'pending' | 'preparing' | 'ready';
}

const ORDERS: Order[] = [
  { queue: 12, type: 'Dine-in', items: 3, total: 185000, status: 'pending' },
  { queue: 13, type: 'Takeaway', items: 1, total: 45000, status: 'preparing' },
  { queue: 14, type: 'Dine-in', items: 5, total: 320000, status: 'preparing' },
  { queue: 15, type: 'Takeaway', items: 2, total: 90000, status: 'ready' },
];

const STATUS_STYLE: Record<Order['status'], { label: string; cls: string }> = {
  pending: { label: 'Chờ xác nhận', cls: 'bg-amber-100 text-amber-700' },
  preparing: { label: 'Đang chuẩn bị', cls: 'bg-blue-100 text-blue-700' },
  ready: { label: 'Sẵn sàng', cls: 'bg-green-100 text-green-700' },
};

const fmtVnd = (n: number) => `${n.toLocaleString('vi-VN')}đ`;

export default function OperatorOrdersPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Hàng đợi đơn</h1>
          <p className="text-sm text-gray-500">Quét QR, xác nhận và cập nhật trạng thái đơn</p>
        </div>
        <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          📷 Quét QR
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {ORDERS.map((o) => {
          const s = STATUS_STYLE[o.status];
          return (
            <div key={o.queue} className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-2xl font-bold text-gray-900">#{o.queue}</span>
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${s.cls}`}>{s.label}</span>
              </div>
              <p className="mt-2 text-sm text-gray-500">
                {o.type} · {o.items} món
              </p>
              <p className="mt-1 text-lg font-semibold text-gray-900">{fmtVnd(o.total)}</p>
              <button className="mt-3 w-full rounded-md border border-blue-600 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50">
                Xem chi tiết
              </button>
            </div>
          );
        })}
      </div>

      <p className="text-xs text-gray-400">(Màn hình tạm — dữ liệu mẫu, sẽ thay bằng feature thật ở phase sau)</p>
    </div>
  );
}
