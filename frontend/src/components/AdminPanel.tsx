
import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  CarFront,
  ClipboardList,
  CreditCard,
  LogOut,
  RefreshCw,
  Search,
  TrendingUp,
  UserRound,
  CheckCircle2,
  Clock3,
  XCircle,
} from 'lucide-react';
import {
  getAdminDashboard,
  getAdminUsers,
  getAdminPassengers,
  getAdminDrivers,
  getAdminOrders,
  getAdminPayments,
  type AdminDashboard,
  type AdminUser,
  type AdminOrder,
  type AdminPayment,
} from '../services/api';
import './AdminPanel.css';

type Props = {
  onLogout: () => void;
};

type Tab =
  | 'dashboard'
  | 'users'
  | 'passengers'
  | 'drivers'
  | 'orders'
  | 'payments';

const menu = [
  { id: 'dashboard', label: 'Обзор', icon: LayoutDashboard },
  { id: 'users', label: 'Пользователи', icon: Users },
  { id: 'passengers', label: 'Пассажиры', icon: UserRound },
  { id: 'drivers', label: 'Водители', icon: CarFront },
  { id: 'orders', label: 'Заказы', icon: ClipboardList },
  { id: 'payments', label: 'Платежи', icon: CreditCard },
] as const;

function formatMoney(value: number) {
  return new Intl.NumberFormat('ru-RU').format(value || 0) + ' сом';
}

function formatDate(value?: string) {
  if (!value) return '—';

  return new Date(value).toLocaleString('ru-RU', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function statusName(status: string) {
  const names: Record<string, string> = {
    SEARCHING: 'Поиск водителя',
    ACCEPTED: 'Принят',
    DRIVER_ARRIVED: 'Водитель прибыл',
    IN_PROGRESS: 'В поездке',
    COMPLETED: 'Завершён',
    CANCELLED: 'Отменён',
    PAID: 'Оплачен',
    PENDING: 'Ожидает',
    FAILED: 'Ошибка',
    REFUNDED: 'Возврат',
  };

  return names[status] || status;
}

export default function AdminPanel({ onLogout }: Props) {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  const [dashboard, setDashboard] =
    useState<AdminDashboard | null>(null);

  const [users, setUsers] = useState<AdminUser[]>([]);
  const [passengers, setPassengers] = useState<AdminUser[]>([]);
  const [drivers, setDrivers] = useState<AdminUser[]>([]);
  const [orders, setOrders] = useState<AdminOrder[]>([]);
  const [payments, setPayments] = useState<AdminPayment[]>([]);

  async function loadData() {
    try {
      setLoading(true);
      setError('');

      switch (tab) {
        case 'dashboard':
          setDashboard(await getAdminDashboard());
          break;
        case 'users':
          setUsers(await getAdminUsers());
          break;
        case 'passengers':
          setPassengers(await getAdminPassengers());
          break;
        case 'drivers':
          setDrivers(await getAdminDrivers());
          break;
        case 'orders':
          setOrders(await getAdminOrders());
          break;
        case 'payments':
          setPayments(await getAdminPayments());
          break;
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Не удалось загрузить данные'
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [tab]);

  const filteredUsers = (tab === 'passengers'
    ? passengers
    : tab === 'drivers'
      ? drivers
      : users
  ).filter((user) =>
    `${user.fullName} ${user.phone}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredOrders = orders.filter((order) =>
    `${order.id} ${order.passengerName} ${order.driverName || ''} ${order.pickupAddress} ${order.destinationAddress}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const filteredPayments = payments.filter((payment) =>
    `${payment.id} ${payment.passengerName} ${payment.status}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-icon">J</div>
          <div>
            <strong>JolGo</strong>
            <span>ADMIN PANEL</span>
          </div>
        </div>

        <div className="admin-menu-title">МЕНЮ</div>

        <nav className="admin-menu">
          {menu.map((item) => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={
                  tab === item.id
                    ? 'admin-menu-item active'
                    : 'admin-menu-item'
                }
                onClick={() => {
                  setTab(item.id);
                  setSearch('');
                }}
              >
                <Icon size={19} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-user">
            <div className="admin-avatar">A</div>
            <div>
              <strong>Администратор</strong>
              <span>JolGo Taxi</span>
            </div>
          </div>

          <button
            className="admin-logout"
            onClick={onLogout}
          >
            <LogOut size={18} />
            Выйти
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-eyebrow">JOLGO TAXI / ADMIN</span>
            <h1>
              {menu.find((item) => item.id === tab)?.label}
            </h1>
          </div>

          <button
            className="admin-refresh"
            onClick={loadData}
            disabled={loading}
          >
            <RefreshCw
              size={17}
              className={loading ? 'spinning' : ''}
            />
            Обновить
          </button>
        </header>

        {error && (
          <div className="admin-error">
            <XCircle size={18} />
            {error}
          </div>
        )}

        {loading && (
          <div className="admin-loading">
            Загружаем данные...
          </div>
        )}

        {!loading && !error && tab === 'dashboard' && dashboard && (
          <section>
            <div className="admin-welcome">
              <div>
                <h2>Добро пожаловать в JolGo Taxi!</h2>
                <p>
                  Здесь собрана основная статистика сервиса.
                </p>
              </div>
              <div className="admin-welcome-icon">
                <TrendingUp size={32} />
              </div>
            </div>

            <div className="admin-stats">
              <StatCard
                title="Всего пользователей"
                value={dashboard.totalUsers}
                icon={<Users />}
                color="blue"
              />
              <StatCard
                title="Пассажиры"
                value={dashboard.totalPassengers}
                icon={<UserRound />}
                color="purple"
              />
              <StatCard
                title="Водители"
                value={dashboard.totalDrivers}
                icon={<CarFront />}
                color="orange"
              />
              <StatCard
                title="Все заказы"
                value={dashboard.totalOrders}
                icon={<ClipboardList />}
                color="green"
              />
              <StatCard
                title="В поиске водителя"
                value={dashboard.searchingOrders}
                icon={<Clock3 />}
                color="orange"
              />
              <StatCard
                title="Активные заказы"
                value={dashboard.activeOrders}
                icon={<TrendingUp />}
                color="blue"
              />
              <StatCard
                title="Завершённые"
                value={dashboard.completedOrders}
                icon={<CheckCircle2 />}
                color="green"
              />
              <StatCard
                title="Получено оплат"
                value={formatMoney(dashboard.totalPaid)}
                icon={<CreditCard />}
                color="purple"
              />
            </div>

            <div className="admin-info-card">
              <div>
                <h3>Платёжная статистика</h3>
                <p>Количество зарегистрированных платежей</p>
              </div>
              <strong>{dashboard.totalPayments}</strong>
            </div>
          </section>
        )}

        {!loading && !error &&
          ['users', 'passengers', 'drivers'].includes(tab) && (
          <section className="admin-content-card">
            <div className="admin-table-heading">
              <div>
                <h2>
                  {tab === 'users'
                    ? 'Все пользователи'
                    : tab === 'passengers'
                      ? 'Список пассажиров'
                      : 'Список водителей'}
                </h2>
                <p>Данные из базы данных JolGo Taxi</p>
              </div>

              <div className="admin-search">
                <Search size={17} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск по имени или телефону"
                />
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>ФИО</th>
                    <th>Телефон</th>
                    <th>Роль</th>
                    <th>Автомобиль</th>
                    <th>Дата регистрации</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.map((user) => (
                    <tr key={user.id}>
                      <td>#{user.id}</td>
                      <td>{user.fullName}</td>
                      <td>{user.phone}</td>
                      <td>
                        <span className="admin-role">
                          {user.role}
                        </span>
                      </td>
                      <td>
                        {user.carModel
                          ? `${user.carModel}, ${user.carColor || ''} ${user.carNumber || ''}`
                          : '—'}
                      </td>
                      <td>{formatDate(user.createdAt)}</td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && (
                    <EmptyRow columns={6} />
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {!loading && !error && tab === 'orders' && (
          <section className="admin-content-card">
            <div className="admin-table-heading">
              <div>
                <h2>Все заказы</h2>
                <p>История поездок и текущие статусы</p>
              </div>
              <SearchBox value={search} onChange={setSearch} />
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Пассажир</th>
                    <th>Водитель</th>
                    <th>Откуда</th>
                    <th>Куда</th>
                    <th>Тариф</th>
                    <th>Цена</th>
                    <th>Статус</th>
                    <th>Дата</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.id}>
                      <td>#{order.id}</td>
                      <td>
                        {order.passengerName}
                        <small>{order.passengerPhone}</small>
                      </td>
                      <td>
                        {order.driverName || 'Не назначен'}
                        <small>{order.driverPhone || ''}</small>
                      </td>
                      <td>{order.pickupAddress}</td>
                      <td>{order.destinationAddress}</td>
                      <td>{order.tariff}</td>
                      <td>{formatMoney(order.price)}</td>
                      <td>
                        <span className={`admin-status ${order.status.toLowerCase()}`}>
                          {statusName(order.status)}
                        </span>
                      </td>
                      <td>{formatDate(order.createdAt)}</td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <EmptyRow columns={9} />
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {!loading && !error && tab === 'payments' && (
          <section className="admin-content-card">
            <div className="admin-table-heading">
              <div>
                <h2>Платежи</h2>
                <p>История оплат заказов</p>
              </div>
              <SearchBox value={search} onChange={setSearch} />
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Заказ</th>
                    <th>Пассажир</th>
                    <th>Сумма</th>
                    <th>Способ оплаты</th>
                    <th>Статус</th>
                    <th>Дата</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredPayments.map((payment) => (
                    <tr key={payment.id}>
                      <td>#{payment.id}</td>
                      <td>#{payment.orderId}</td>
                      <td>{payment.passengerName}</td>
                      <td>{formatMoney(payment.amount)}</td>
                      <td>{payment.paymentMethod}</td>
                      <td>
                        <span className={`admin-status ${payment.status.toLowerCase()}`}>
                          {statusName(payment.status)}
                        </span>
                      </td>
                      <td>{formatDate(payment.createdAt)}</td>
                    </tr>
                  ))}
                  {filteredPayments.length === 0 && (
                    <EmptyRow columns={7} />
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}

function StatCard({
  title,
  value,
  icon,
  color,
}: {
  title: string;
  value: string | number;
  icon: React.ReactNode;
  color: string;
}) {
  return (
    <div className="admin-stat-card">
      <div className={`admin-stat-icon ${color}`}>
        {icon}
      </div>
      <span>{title}</span>
      <strong>{value}</strong>
    </div>
  );
}

function SearchBox({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="admin-search">
      <Search size={17} />
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Поиск..."
      />
    </div>
  );
}

function EmptyRow({ columns }: { columns: number }) {
  return (
    <tr>
      <td colSpan={columns} className="admin-empty">
        Данные не найдены
      </td>
    </tr>
  );
}
