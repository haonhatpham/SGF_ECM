// Temporary admin CRUD mockup (static data) — will be replaced by the real
// product/menu management feature in a later phase.
interface Product {
  id: number;
  name: string;
  category: string;
  brand: string;
  color: string;
  stock: number;
  price: number;
}

const PRODUCTS: Product[] = [
  { id: 1, name: 'Apple iPhone 15', category: 'Phone', brand: 'Apple', color: 'Black', stock: 13, price: 829.99 },
  { id: 2, name: 'Apple iPhone 14', category: 'Phone', brand: 'Apple', color: 'Blue', stock: 22, price: 729.99 },
  { id: 3, name: 'Samsung Galaxy S24 Ultra', category: 'Phone', brand: 'Samsung', color: 'Onyx Black', stock: 12, price: 1419.99 },
  { id: 4, name: 'Samsung Galaxy Plus', category: 'Phone', brand: 'Samsung', color: 'Gray', stock: 0, price: 999.99 },
  { id: 5, name: 'Apple AirPods Pro', category: 'Accessories', brand: 'Apple', color: 'White', stock: 3, price: 187 },
  { id: 6, name: 'Samsung Galaxy Buds 3', category: 'Accessories', brand: 'Samsung', color: 'Black', stock: 199, price: 199.99 },
];

const fmt = (n: number) => `$${n.toFixed(2)}`;

export default function AdminDashboardPage() {
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">CRUD Operations</h1>
          <p className="text-sm text-gray-500">Quản lý sản phẩm, danh mục và kho</p>
        </div>
        <button className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700">
          + Thêm sản phẩm
        </button>
      </div>

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white shadow-sm">
        {/* Toolbar */}
        <div className="flex items-center justify-between gap-3 border-b border-gray-100 p-4">
          <input
            type="text"
            placeholder="Tìm sản phẩm..."
            className="w-72 rounded-md border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
          />
          <div className="flex gap-2">
            <button className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50">
              Bộ lọc
            </button>
            <button className="rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-600 hover:bg-gray-50">
              Thao tác
            </button>
          </div>
        </div>

        {/* Table */}
        <table className="w-full text-left text-sm">
          <thead className="bg-gray-50 text-xs uppercase text-gray-500">
            <tr>
              <th className="w-10 px-4 py-3">
                <input type="checkbox" />
              </th>
              <th className="px-4 py-3">Sản phẩm</th>
              <th className="px-4 py-3">Danh mục</th>
              <th className="px-4 py-3">Thương hiệu</th>
              <th className="px-4 py-3">Màu</th>
              <th className="px-4 py-3">Tồn kho</th>
              <th className="px-4 py-3">Giá</th>
              <th className="px-4 py-3 text-right">Hành động</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {PRODUCTS.map((p) => (
              <tr key={p.id} className="hover:bg-gray-50">
                <td className="px-4 py-3">
                  <input type="checkbox" />
                </td>
                <td className="px-4 py-3 font-medium text-gray-900">{p.name}</td>
                <td className="px-4 py-3 text-gray-600">{p.category}</td>
                <td className="px-4 py-3 text-gray-600">{p.brand}</td>
                <td className="px-4 py-3 text-gray-600">{p.color}</td>
                <td className="px-4 py-3">
                  <span
                    className={`inline-flex items-center gap-1 ${
                      p.stock === 0 ? 'text-red-500' : p.stock < 10 ? 'text-amber-500' : 'text-green-600'
                    }`}
                  >
                    ● {p.stock}
                  </span>
                </td>
                <td className="px-4 py-3 font-medium text-gray-900">{fmt(p.price)}</td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-2 text-gray-400">
                    <button className="hover:text-blue-600" title="Sửa">✎</button>
                    <button className="hover:text-red-600" title="Xóa">🗑</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-gray-100 p-4 text-sm text-gray-500">
          <span>Hiển thị 1 - {PRODUCTS.length} / 300</span>
          <div className="flex gap-1">
            <button className="rounded border border-gray-300 px-3 py-1 hover:bg-gray-50">‹</button>
            <button className="rounded bg-blue-600 px-3 py-1 text-white">1</button>
            <button className="rounded border border-gray-300 px-3 py-1 hover:bg-gray-50">2</button>
            <button className="rounded border border-gray-300 px-3 py-1 hover:bg-gray-50">3</button>
            <button className="rounded border border-gray-300 px-3 py-1 hover:bg-gray-50">›</button>
          </div>
        </div>
      </div>

      <p className="text-xs text-gray-400">(Màn hình tạm — dữ liệu mẫu, sẽ thay bằng feature thật ở phase sau)</p>
    </div>
  );
}
