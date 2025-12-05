import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Users,
  Receipt,
  ArrowRightLeft,
  Home,
  Settings,
  ChevronLeft,
  CheckCircle2,
  Clock,
  AlertCircle,
  LogOut,
  User,
  Wallet,
  QrCode,
  Bell,
  Link as LinkIcon,
  Copy,
  CheckSquare,
  Square,
  X,
  ChevronRight,
  History,
  Send,
  Lock,
  Unlock
} from 'lucide-react';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utility Functions ---

function cn(...inputs) {
  return twMerge(clsx(inputs));
}

const formatCurrency = (amount) => {
  return new Intl.NumberFormat('ja-JP', { style: 'currency', currency: 'JPY' }).format(amount);
};

// Calculate debts
const calculateSettlements = (expenses, memberIds) => {
  const balances = {};
  memberIds.forEach(id => balances[id] = 0);

  expenses.forEach(expense => {
    const paidAmount = expense.amount;
    const payer = expense.payerId;
    const targets = expense.targets;

    if (targets.length === 0) return;

    // Payer gets + paidAmount
    balances[payer] += paidAmount;

    // Targets get - splitAmount
    const splitAmount = paidAmount / targets.length;
    targets.forEach(targetId => {
      balances[targetId] -= splitAmount;
    });
  });

  let debtors = [];
  let creditors = [];

  Object.keys(balances).forEach(userId => {
    const amount = balances[userId];
    if (amount < -1) debtors.push({ id: userId, amount });
    if (amount > 1) creditors.push({ id: userId, amount });
  });

  debtors.sort((a, b) => a.amount - b.amount);
  creditors.sort((a, b) => b.amount - a.amount);

  const settlements = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    let debtor = debtors[i];
    let creditor = creditors[j];

    let amount = Math.min(Math.abs(debtor.amount), creditor.amount);
    amount = Math.floor(amount);

    if (amount > 0) {
      settlements.push({
        from: debtor.id,
        to: creditor.id,
        amount: amount
      });
    }

    debtor.amount += amount;
    creditor.amount -= amount;

    if (Math.abs(debtor.amount) < 1) i++;
    if (creditor.amount < 1) j++;
  }

  return settlements;
};

// --- Mock Data & Types ---

const MOCK_USERS = [
  {
    id: 'u1',
    name: '田中 太郎',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Taro',
    email: 'taro@example.com',
    paymentInfo: {
      paypay: 'taro_pay_id',
      bank: '三井住友 渋谷支店 普通 1234567'
    }
  },
  {
    id: 'u2',
    name: '佐藤 花子',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Hanako',
    email: 'hanako@example.com',
    paymentInfo: {
      paypay: 'hanako_flower',
      bank: '三菱UFJ 新宿支店 普通 7654321'
    }
  },
  {
    id: 'u3',
    name: '鈴木 一郎',
    avatar: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Ichiro',
    email: 'ichiro@example.com',
    paymentInfo: {
      paypay: null,
      bank: 'みずほ 池袋支店 普通 9988776'
    }
  },
];

const INITIAL_EVENTS = [
  {
    id: 'e1',
    title: '箱根温泉旅行',
    date: '2023-11-15',
    memo: '一泊二日のグループ旅行',
    members: ['u1', 'u2', 'u3'],
    ownerId: 'u1',
    status: 'OPEN',
  },
  {
    id: 'e2',
    title: '週末飲み会',
    date: '2023-11-20',
    memo: '渋谷で飲み',
    members: ['u1', 'u2'],
    ownerId: 'u2',
    status: 'CLOSED',
  }
];

const INITIAL_EXPENSES = [
  {
    id: 'ex1',
    eventId: 'e1',
    title: 'レンタカー代',
    amount: 15000,
    payerId: 'u1',
    targets: ['u1', 'u2', 'u3'],
    createdAt: '2023-11-15T10:00:00',
    history: []
  },
  {
    id: 'ex2',
    eventId: 'e1',
    title: 'ランチ（海鮮丼）',
    amount: 6000,
    payerId: 'u2',
    targets: ['u1', 'u2', 'u3'],
    createdAt: '2023-11-15T12:30:00',
    history: []
  },
  {
    id: 'ex3',
    eventId: 'e2',
    title: '居酒屋',
    amount: 10000,
    payerId: 'u1',
    targets: ['u1', 'u2'],
    createdAt: '2023-11-20T19:00:00',
    history: []
  }
];

const INITIAL_SETTLEMENT_STATUS = {};

const INITIAL_NOTIFICATIONS = [
  { id: 'n1', targetUserId: 'u1', text: '佐藤 花子さんが「箱根温泉旅行」に参加しました', read: false, time: '1日前' },
  { id: 'n2', targetUserId: 'u2', text: '田中 太郎さんが「箱根温泉旅行」を作成しました', read: true, time: '2日前' },
];

const APP_BACKGROUND = 'radial-gradient(circle at 15% 20%, rgba(13,148,136,0.10), transparent 35%), radial-gradient(circle at 85% 10%, rgba(59,130,246,0.10), transparent 30%), radial-gradient(circle at 50% 100%, rgba(15,118,110,0.06), transparent 25%)';

// --- Components ---

const Avatar = ({ url, name, size = 'md', className }) => {
  const sizeClass = size === 'sm' ? 'w-8 h-8' : size === 'lg' ? 'w-16 h-16' : 'w-10 h-10';
  return (
    <img
      src={url}
      alt={name}
      className={cn(`${sizeClass} rounded-full border border-gray-200 bg-gray-100 object-cover`, className)}
    />
  );
};

const Badge = ({ status }) => {
  const styles = {
    UNPAID: 'bg-red-50 text-red-600 border-red-100',
    PENDING: 'bg-amber-50 text-amber-600 border-amber-100',
    PAID: 'bg-teal-50 text-teal-600 border-teal-100',
  };

  const labels = {
    UNPAID: '未払い',
    PENDING: '承認待ち',
    PAID: '精算済',
  };

  return (
    <span className={cn("px-2.5 py-1 rounded-full text-[10px] font-bold border", styles[status] || styles.UNPAID)}>
      {labels[status] || status}
    </span>
  );
};

const Button = ({ children, className, variant = 'primary', ...props }) => {
  const variants = {
    primary: 'bg-teal-600 text-white hover:bg-teal-700 shadow-sm shadow-teal-200',
    secondary: 'bg-white text-slate-700 border border-gray-200 hover:bg-gray-50 shadow-sm',
    danger: 'bg-red-50 text-red-600 border border-red-100 hover:bg-red-100',
    ghost: 'text-gray-500 hover:bg-gray-100 hover:text-gray-700',
  };

  return (
    <button
      className={cn(
        "flex items-center justify-center gap-2 px-4 py-3 rounded-2xl font-bold transition-all active:scale-95 disabled:opacity-50 disabled:pointer-events-none",
        variants[variant],
        className
      )}
      {...props}
    >
      {children}
    </button>
  );
};

const Card = ({ children, className, onClick }) => (
  <div
    onClick={onClick}
    className={cn(
      "bg-white rounded-2xl p-4 shadow-sm border border-gray-100 transition-all",
      onClick && "active:scale-[0.98] cursor-pointer hover:shadow-md",
      className
    )}
  >
    {children}
  </div>
);

// --- Main Application ---

export default function ChaserApp() {
  const [currentUser, setCurrentUser] = useState(MOCK_USERS[0]);
  const [view, setView] = useState('HOME');
  const [selectedEventId, setSelectedEventId] = useState(null);
  const [selectedExpenseId, setSelectedExpenseId] = useState(null);

  const [events, setEvents] = useState(INITIAL_EVENTS);
  const [expenses, setExpenses] = useState(INITIAL_EXPENSES);
  const [settlementStatus, setSettlementStatus] = useState(INITIAL_SETTLEMENT_STATUS);
  const [notifications, setNotifications] = useState(INITIAL_NOTIFICATIONS);

  const [paymentModalData, setPaymentModalData] = useState(null);

  const currentEvent = events.find(e => e.id === selectedEventId);
  const currentEventExpenses = expenses.filter(e => e.eventId === selectedEventId).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  const myNotifications = useMemo(() => {
    return notifications.filter(n => n.targetUserId === currentUser.id || !n.targetUserId);
  }, [notifications, currentUser.id]);

  const goHome = () => setView('HOME');
  const goFriends = () => setView('FRIENDS');
  const goNotifications = () => setView('NOTIFICATIONS');
  const goToEvent = (id) => {
    setSelectedEventId(id);
    setView('EVENT_DETAIL');
  };

  const goToCreateExpense = () => {
    setSelectedExpenseId(null);
    setView('EXPENSE_FORM');
  };

  const goToEditExpense = (expenseId) => {
    setSelectedExpenseId(expenseId);
    setView('EXPENSE_FORM');
  };

  const goToCreateEvent = () => setView('CREATE_EVENT');

  const handleAddExpense = (newExpense) => {
    setExpenses([newExpense, ...expenses]);
    setView('EVENT_DETAIL');
  };

  const handleUpdateExpense = (updatedExpense, changeLog) => {
    setExpenses(prev => prev.map(ex => {
      if (ex.id === updatedExpense.id) {
        return {
          ...updatedExpense,
          history: [
            {
              id: `h${Date.now()}`,
              date: new Date().toISOString(),
              editorId: currentUser.id,
              details: changeLog
            },
            ...(ex.history || [])
          ]
        };
      }
      return ex;
    }));
    setView('EVENT_DETAIL');
  };

  const handleCreateEvent = (newEvent) => {
    setEvents([newEvent, ...events]);
    setView('HOME');
  };

  const handleToggleEventStatus = (eventId) => {
    setEvents(prev => prev.map(e => {
      if (e.id === eventId) {
        return { ...e, status: e.status === 'OPEN' ? 'CLOSED' : 'OPEN' };
      }
      return e;
    }));
  };

  const updateSettlementStatus = (eventId, fromId, toId, newStatus) => {
    const key = `${eventId}-${fromId}-${toId}`;
    setSettlementStatus(prev => ({
      ...prev,
      [key]: newStatus
    }));

    const event = events.find(e => e.id === eventId);
    const eventTitle = event ? event.title : 'イベント';

    if (newStatus === 'PENDING') {
      const fromUser = MOCK_USERS.find(u => u.id === fromId);
      const newNotification = {
        id: `n${Date.now()}`,
        targetUserId: toId,
        text: `${fromUser.name}さんが「${eventTitle}」の支払いを完了し、承認待ちになりました`,
        read: false,
        time: 'たった今'
      };
      setNotifications(prev => [newNotification, ...prev]);
    } else if (newStatus === 'PAID') {
      const toUser = MOCK_USERS.find(u => u.id === toId);
      const newNotification = {
        id: `n${Date.now()}`,
        targetUserId: fromId,
        text: `${toUser.name}さんが「${eventTitle}」の支払いを承認しました`,
        read: false,
        time: 'たった今'
      };
      setNotifications(prev => [newNotification, ...prev]);
    }
  };

  const handleCopyLink = () => {
    alert('招待リンクをクリップボードにコピーしました:\nhttps://chaser.app/invite/xyz123');
  };

  // --- Screens ---

  const UserSwitcher = () => (
    <div
      className="bg-white/80 backdrop-blur-md border-b border-gray-200 p-4 sticky top-0 z-50 flex justify-between items-center"
      style={{ paddingTop: 'calc(env(safe-area-inset-top, 12px) + 8px)' }}
    >
      <div className="flex items-center gap-2">
        <div className="font-bold text-xl tracking-tight text-teal-600">Chaser</div>
      </div>
      <div className="flex items-center gap-3">
        <select
          className="bg-slate-100 border-none rounded-lg px-3 py-1.5 text-sm font-medium text-slate-700 focus:ring-2 focus:ring-teal-500 outline-none cursor-pointer"
          value={currentUser.id}
          onChange={(e) => setCurrentUser(MOCK_USERS.find(u => u.id === e.target.value))}
        >
          {MOCK_USERS.map(u => (
            <option key={u.id} value={u.id}>{u.name}</option>
          ))}
        </select>
        <Avatar url={currentUser.avatar} name={currentUser.name} size="sm" />
      </div>
    </div>
  );

  const HomeScreen = () => {
    const unreadCount = myNotifications.filter(n => !n.read).length;

    return (
      <div className="p-5 pb-32 space-y-6 animate-in fade-in duration-500">
        <div className="flex justify-between items-end">
          <h1 className="text-3xl font-bold text-slate-900 tracking-tight">イベント</h1>
          <div className="flex gap-3">
            <button onClick={goNotifications} className="relative p-3 text-slate-400 hover:bg-slate-100 rounded-full transition-colors">
              <Bell size={24} />
              {unreadCount > 0 && (
                <span className="absolute top-2 right-2 w-2.5 h-2.5 bg-red-500 rounded-full border-2 border-white"></span>
              )}
            </button>
            <Button onClick={goToCreateEvent} className="py-2 px-5 rounded-full shadow-teal-200/50">
              <Plus size={20} strokeWidth={2.5} />
              <span>作成</span>
            </Button>
          </div>
        </div>

        <div className="space-y-4">
          {events.map(event => {
            const evExpenses = expenses.filter(e => e.eventId === event.id);
            const settlements = calculateSettlements(evExpenses, event.members);

            const myDebts = settlements.filter(s => s.from === currentUser.id);
            const myCredits = settlements.filter(s => s.to === currentUser.id);

            const totalDebt = myDebts.reduce((sum, s) => sum + s.amount, 0);
            const totalCredit = myCredits.reduce((sum, s) => sum + s.amount, 0);

            const isClosed = event.status === 'CLOSED';

            return (
              <Card key={event.id} onClick={() => goToEvent(event.id)} className="relative overflow-hidden group">
                {isClosed ? (
                  <div className="absolute top-0 right-0 bg-slate-800 text-white text-[10px] px-3 py-1.5 rounded-bl-xl font-bold flex items-center gap-1.5 z-10">
                    <Lock size={10} /> 精算中
                  </div>
                ) : (
                  <div className="absolute top-0 right-0 bg-teal-50 text-teal-700 text-[10px] px-3 py-1.5 rounded-bl-xl font-bold flex items-center gap-1.5 z-10">
                    <Unlock size={10} /> 集計中
                  </div>
                )}

                <div className="mb-4">
                  <div className="flex justify-between items-start mb-1">
                    <h3 className="font-bold text-xl text-slate-900 group-hover:text-teal-600 transition-colors">{event.title}</h3>
                  </div>
                  <div className="text-xs font-medium text-slate-400 mb-3">{event.date}</div>
                  <p className="text-sm text-slate-500 line-clamp-1">{event.memo}</p>
                </div>

                <div className="bg-slate-50 rounded-xl p-4 text-sm mb-4 border border-slate-100">
                  {(totalDebt === 0 && totalCredit === 0) ? (
                    <div className="text-slate-400 flex items-center gap-2 font-medium">
                      <CheckCircle2 size={18} />
                      精算はありません
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {totalDebt > 0 && (
                        <div className="text-red-500 font-bold flex items-center gap-2">
                          <ArrowRightLeft size={18} />
                          計 {formatCurrency(totalDebt)} を支払う
                        </div>
                      )}
                      {totalCredit > 0 && (
                        <div className="text-teal-600 font-bold flex items-center gap-2">
                          <Wallet size={18} />
                          計 {formatCurrency(totalCredit)} を受け取る
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-50">
                  <div className="flex -space-x-2">
                    {event.members.map(mid => {
                      const m = MOCK_USERS.find(u => u.id === mid);
                      return m ? <Avatar key={mid} url={m.avatar} name={m.name} size="sm" className="border-2 border-white w-8 h-8" /> : null;
                    })}
                  </div>
                  <span className="text-xs font-medium text-slate-400">メンバー {event.members.length}人</span>
                </div>
              </Card>
            );
          })}
        </div>
      </div>
    );
  };

  const FriendsScreen = () => {
    const [selectedFriendId, setSelectedFriendId] = useState(null);

    const friendBalances = useMemo(() => {
      const balances = {};
      MOCK_USERS.forEach(u => {
        if (u.id !== currentUser.id) balances[u.id] = { amount: 0, items: [] };
      });
      events.forEach(event => {
        const evExpenses = expenses.filter(e => e.eventId === event.id);
        const settlements = calculateSettlements(evExpenses, event.members);
        settlements.forEach(s => {
          const status = settlementStatus[`${event.id}-${s.from}-${s.to}`] || 'UNPAID';
          if (status !== 'UNPAID') return;
          if (s.from === currentUser.id) {
            if (balances[s.to]) {
              balances[s.to].amount -= s.amount;
              balances[s.to].items.push({ ...s, eventId: event.id, direction: 'DEBT' });
            }
          } else if (s.to === currentUser.id) {
            if (balances[s.from]) {
              balances[s.from].amount += s.amount;
              balances[s.from].items.push({ ...s, eventId: event.id, direction: 'CREDIT' });
            }
          }
        });
      });
      return balances;
    }, [expenses, settlementStatus, currentUser]);

    const handleBulkSettle = (e, friendId, debtItems) => {
      e.stopPropagation();
      const friend = MOCK_USERS.find(u => u.id === friendId);
      const totalAmount = debtItems.reduce((sum, item) => sum + item.amount, 0);

      setPaymentModalData({
        toUser: friend,
        amount: totalAmount,
        fromId: currentUser.id,
        bulkItems: debtItems
      });
    };

    if (selectedFriendId) {
      const friend = MOCK_USERS.find(u => u.id === selectedFriendId);
      const data = friendBalances[selectedFriendId];
      if (!friend || !data) return <div className="p-4" onClick={() => setSelectedFriendId(null)}>Error</div>;

      return (
        <div className="p-5 pb-32 space-y-6 min-h-screen bg-slate-50 animate-in slide-in-from-right duration-300">
          <div className="flex items-center gap-3">
            <button onClick={() => setSelectedFriendId(null)} className="p-2 bg-white rounded-full shadow-sm hover:bg-slate-50 transition-colors"><ChevronLeft size={24} className="text-slate-600" /></button>
            <h2 className="font-bold text-xl text-slate-900">{friend.name} との内訳</h2>
          </div>

          <Card className="flex flex-col items-center py-8">
            <Avatar url={friend.avatar} name={friend.name} size="lg" className="w-24 h-24 mb-4 shadow-md" />
            <div className="font-bold text-2xl text-slate-900">{friend.name}</div>
            <div className={cn("text-4xl font-bold mt-2 tracking-tight", data.amount > 0 ? 'text-teal-600' : data.amount < 0 ? 'text-red-500' : 'text-slate-400')}>
              {data.amount > 0 ? '+' : ''}{formatCurrency(data.amount)}
            </div>
            <div className="text-xs font-bold text-slate-400 mt-2 uppercase tracking-wider">合計バランス（未精算）</div>
          </Card>

          <div className="space-y-3">
            <h3 className="font-bold text-slate-500 px-1 text-sm uppercase tracking-wider">内訳リスト</h3>
            {data.items.length === 0 ? (
              <div className="text-center text-slate-400 py-10 font-medium">未精算の項目はありません</div>
            ) : (
              data.items.map((item, idx) => {
                const event = events.find(e => e.id === item.eventId);
                const isDebt = item.direction === 'DEBT';
                return (
                  <Card key={idx} className="flex justify-between items-center" onClick={() => goToEvent(event.id)}>
                    <div>
                      <div className="font-bold text-slate-900">{event?.title || '不明なイベント'}</div>
                      <div className="text-xs font-medium text-slate-400 mt-1">{event?.date}</div>
                    </div>
                    <div className="text-right">
                      <div className={cn("font-bold text-lg", isDebt ? 'text-red-500' : 'text-teal-600')}>
                        {isDebt ? '-' : '+'}{formatCurrency(item.amount)}
                      </div>
                      <div className="text-[10px] text-slate-400 flex items-center justify-end gap-1 mt-1 font-medium">
                        詳細へ <ChevronRight size={10} />
                      </div>
                    </div>
                  </Card>
                );
              })
            )}
          </div>
        </div>
      );
    }

    return (
      <div className="p-5 pb-32 space-y-6 animate-in fade-in duration-500">
        <h1 className="text-3xl font-bold text-slate-900 tracking-tight">友達・一括精算</h1>
        <div className="space-y-4">
          {Object.entries(friendBalances).map(([friendId, data]) => {
            const friend = MOCK_USERS.find(u => u.id === friendId);
            if (!friend) return null;
            const { amount } = data;
            const hasDebt = amount < 0;
            const hasCredit = amount > 0;

            return (
              <Card
                key={friendId}
                onClick={() => setSelectedFriendId(friendId)}
                className="group"
              >
                <div className="flex items-center gap-4 mb-3">
                  <Avatar url={friend.avatar} name={friend.name} className="w-12 h-12" />
                  <div className="flex-1">
                    <div className="font-bold text-lg text-slate-900">{friend.name}</div>
                    <div className="text-xs font-medium text-slate-400">ID: {friendId}</div>
                  </div>
                  <div className="text-right">
                    {amount !== 0 && (
                      <div className={cn("font-bold text-xl", hasCredit ? 'text-teal-600' : 'text-red-500')}>
                        {hasCredit ? '+' : ''}{formatCurrency(amount)}
                      </div>
                    )}
                    {amount === 0 && <div className="text-slate-400 text-sm font-medium">貸し借りなし</div>}
                  </div>
                  <ChevronRight size={20} className="text-slate-300 group-hover:text-teal-500 transition-colors" />
                </div>
                {hasDebt && (
                  <div className="bg-red-50 p-4 rounded-xl border border-red-100 flex flex-col gap-3">
                    <div className="text-xs font-bold text-red-600 flex items-center gap-1.5">
                      <AlertCircle size={14} />
                      <span>未払いの精算があります</span>
                    </div>
                    <Button
                      variant="danger"
                      onClick={(e) => handleBulkSettle(e, friendId, data.items)}
                      className="w-full py-2.5 text-sm bg-red-500 text-white hover:bg-red-600 border-none shadow-red-200"
                    >
                      まとめて支払う ({formatCurrency(Math.abs(amount))})
                    </Button>
                  </div>
                )}
                {hasCredit && (
                  <div className="bg-teal-50 p-3 rounded-xl border border-teal-100">
                    <div className="text-xs font-bold text-teal-700 flex items-center gap-1.5">
                      <Wallet size={14} />
                      <span>{formatCurrency(amount)} 受け取り予定があります</span>
                    </div>
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      </div>
    );
  };

  const NotificationsScreen = () => (
    <div className="p-5 pb-32 space-y-4 min-h-screen bg-slate-50 animate-in fade-in duration-500">
      <div className="flex items-center gap-3 mb-6">
        <button onClick={goHome} className="p-2 hover:bg-slate-200 rounded-full transition-colors"><ChevronLeft className="text-slate-600" /></button>
        <h1 className="text-2xl font-bold text-slate-900">通知</h1>
      </div>
      {myNotifications.map(n => (
        <Card key={n.id} className={cn("border-l-4", n.read ? 'border-l-transparent' : 'border-l-teal-500 bg-teal-50/30')}>
          <p className="text-sm font-medium text-slate-900 mb-2 leading-relaxed">{n.text}</p>
          <p className="text-xs font-bold text-slate-400">{n.time}</p>
        </Card>
      ))}
      {myNotifications.length === 0 && <div className="text-center text-slate-400 mt-20 font-medium">通知はありません</div>}
    </div>
  );

  const EventDetailScreen = () => {
    const [activeTab, setActiveTab] = useState('settlements');
    const isClosed = currentEvent.status === 'CLOSED';
    const isOpen = currentEvent.status === 'OPEN';

    const settlements = useMemo(() =>
      calculateSettlements(currentEventExpenses, currentEvent.members),
      [currentEventExpenses, currentEvent.members]);

    const handlePayClick = (toUserId, amount, fromId) => {
      const toUser = MOCK_USERS.find(u => u.id === toUserId);
      setPaymentModalData({ toUser, amount, eventId: currentEvent.id, fromId });
    };

    const handleRemind = (targetUserId, amount) => {
      const targetUser = MOCK_USERS.find(u => u.id === targetUserId);
      alert(`${targetUser.name} さんに催促の通知を送りました。`);

      const newNotification = {
        id: `n${Date.now()}`,
        targetUserId: targetUserId,
        text: `${currentUser.name}さんが「${currentEvent.title}」の支払い（${formatCurrency(amount)}）の催促をしています`,
        read: false,
        time: 'たった今'
      };
      setNotifications([newNotification, ...notifications]);
    };

    return (
      <div className="flex flex-col h-full bg-slate-50 relative animate-in slide-in-from-right duration-300">
        <div className="bg-white/80 backdrop-blur-md sticky top-0 z-40 shadow-sm border-b border-gray-100">
          <div className="px-4 py-3 flex items-center gap-3">
            <button onClick={goHome} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
              <ChevronLeft className="text-slate-600" size={24} />
            </button>
            <div className="flex-1 min-w-0">
              <h2 className="font-bold text-lg text-slate-900 truncate">{currentEvent.title}</h2>
            </div>
            <button className="p-2 text-slate-400 hover:text-slate-600 transition-colors">
              <Settings size={24} />
            </button>
          </div>

          <div className={cn("mx-4 mb-3 p-3 rounded-xl flex items-center justify-between text-xs font-bold transition-colors shadow-inner", isClosed ? 'bg-slate-800 text-white' : 'bg-teal-50 text-teal-800')}>
            <div className="flex items-center gap-2">
              {isClosed ? <Lock size={14} /> : <Unlock size={14} />}
              <span>{isClosed ? '精算中 (支出入力ロック)' : '集計中 (支出入力可能)'}</span>
            </div>
            <button
              onClick={() => handleToggleEventStatus(currentEvent.id)}
              className={cn("px-3 py-1.5 rounded-lg border transition-all active:scale-95", isClosed ? 'bg-white text-slate-900 border-transparent hover:bg-slate-200' : 'bg-white text-teal-600 border-teal-200 hover:bg-teal-50')}
            >
              {isClosed ? '集計に戻す' : '入力を締め切る'}
            </button>
          </div>

          <div className="flex px-4">
            {[
              { id: 'settlements', label: '精算', icon: ArrowRightLeft },
              { id: 'expenses', label: '支出', icon: Receipt },
              { id: 'members', label: 'メンバー', icon: Users },
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={cn(
                  "flex-1 py-3 text-sm font-bold flex justify-center items-center gap-2 transition-colors relative rounded-t-lg",
                  activeTab === tab.id ? 'text-teal-600 bg-slate-50/50' : 'text-slate-400 hover:text-slate-600'
                )}
              >
                <tab.icon size={18} />
                {tab.label}
                {activeTab === tab.id && (
                  <div className="absolute bottom-0 left-4 right-4 h-0.5 bg-teal-600 rounded-full" />
                )}
              </button>
            ))}
          </div>
        </div>

        <div className="p-5 flex-1 overflow-y-auto pb-32">

          {activeTab === 'settlements' && (
            <div className="space-y-5">
              {isOpen && (
                <div className="bg-amber-50 text-amber-800 p-4 rounded-2xl border border-amber-100 text-sm flex items-start gap-3">
                  <AlertCircle size={20} className="shrink-0 mt-0.5 text-amber-600" />
                  <div>
                    <span className="font-bold">現在、支出入力期間中です。</span>
                    <p className="mt-1 opacity-90">支払いや催促を行うには、イベントのステータスを「精算中」に変更してください。</p>
                  </div>
                </div>
              )}

              <div className="bg-gradient-to-br from-slate-800 to-slate-900 rounded-2xl p-6 text-white shadow-xl shadow-slate-200">
                <h3 className="text-sm font-medium opacity-70 mb-2">あなたの精算状況</h3>
                {(() => {
                  const myPay = settlements.filter(s => s.from === currentUser.id).reduce((a, c) => a + c.amount, 0);
                  const myRec = settlements.filter(s => s.to === currentUser.id).reduce((a, c) => a + c.amount, 0);
                  if (myPay > 0) return <div className="text-3xl font-bold tracking-tight">支払い総額: {formatCurrency(myPay)}</div>;
                  if (myRec > 0) return <div className="text-3xl font-bold tracking-tight">受取総額: {formatCurrency(myRec)}</div>;
                  return <div className="text-2xl font-bold tracking-tight">精算完了 🎉</div>;
                })()}
              </div>

              <h3 className="font-bold text-slate-500 px-1 text-sm uppercase tracking-wider">精算リスト</h3>

              {settlements.length === 0 ? (
                <div className="text-center py-10 text-slate-400 font-medium">精算は必要ありません</div>
              ) : (
                settlements.map((s, idx) => {
                  const fromUser = MOCK_USERS.find(u => u.id === s.from);
                  const toUser = MOCK_USERS.find(u => u.id === s.to);
                  const statusKey = `${currentEvent.id}-${s.from}-${s.to}`;
                  const status = settlementStatus[statusKey] || 'UNPAID';
                  const isMePayer = s.from === currentUser.id;
                  const isMeReceiver = s.to === currentUser.id;

                  return (
                    <Card key={idx} className="flex flex-col gap-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 flex-1">
                          <Avatar url={fromUser.avatar} name={fromUser.name} />
                          <div className="flex flex-col items-center px-2">
                            <ArrowRightLeft size={16} className="text-slate-300" />
                            <span className="text-[10px] text-slate-400 font-bold mt-1">{formatCurrency(s.amount)}</span>
                          </div>
                          <Avatar url={toUser.avatar} name={toUser.name} />
                        </div>
                        <div className="text-right">
                          <div className="font-bold text-slate-900 text-xl">{formatCurrency(s.amount)}</div>
                          <div className="mt-1 flex justify-end"><Badge status={status} /></div>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-slate-50 flex justify-end gap-3">
                        {isMeReceiver && status === 'UNPAID' && (
                          <button
                            onClick={() => handleRemind(s.from, s.amount)}
                            disabled={isOpen}
                            className={cn("mr-auto text-xs font-bold flex items-center gap-1.5 px-3 py-2 rounded-lg transition-colors",
                              isOpen ? 'text-slate-300 cursor-not-allowed' : 'text-teal-600 hover:bg-teal-50'
                            )}
                          >
                            <Send size={14} />
                            催促する
                          </button>
                        )}

                        {isMePayer && status === 'UNPAID' && (
                          <Button
                            onClick={() => handlePayClick(s.to, s.amount, s.from)}
                            disabled={isOpen}
                            className={cn("w-full sm:w-auto py-2.5 text-sm", isOpen && "bg-slate-200 text-slate-400 shadow-none")}
                          >
                            支払う
                          </Button>
                        )}
                        {isMePayer && status === 'PENDING' && (
                          <div className="text-sm text-amber-600 font-bold flex items-center gap-1.5 bg-amber-50 px-3 py-2 rounded-lg">
                            <Clock size={16} /> 承認待ちです
                          </div>
                        )}

                        {isMeReceiver && status === 'PENDING' && (
                          <Button
                            onClick={() => updateSettlementStatus(currentEvent.id, s.from, s.to, 'PAID')}
                            className="bg-blue-600 hover:bg-blue-700 shadow-blue-200 w-full sm:w-auto py-2.5 text-sm"
                          >
                            受け取り承認
                          </Button>
                        )}
                        {status === 'PAID' && (
                          <div className="text-sm text-teal-600 font-bold flex items-center gap-1.5 ml-auto bg-teal-50 px-3 py-2 rounded-lg">
                            <CheckCircle2 size={16} /> 完了済み
                          </div>
                        )}
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          )}

          {activeTab === 'expenses' && (
            <div className="space-y-3">
              {isClosed && (
                <div className="text-center text-xs font-bold text-slate-500 py-2 flex items-center justify-center gap-1.5">
                  <Lock size={12} />
                  精算中のため、支出の編集はできません
                </div>
              )}
              {currentEventExpenses.map(exp => {
                const payer = MOCK_USERS.find(u => u.id === exp.payerId);
                const isPartial = exp.targets.length < currentEvent.members.length;
                return (
                  <Card
                    key={exp.id}
                    onClick={() => !isClosed && goToEditExpense(exp.id)}
                    className={cn("flex items-center justify-between", isClosed && "opacity-60 pointer-events-none")}
                  >
                    <div className="flex items-center gap-4">
                      <div className="bg-slate-100 p-3 rounded-full text-slate-500">
                        <Receipt size={20} />
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-lg">{exp.title}</div>
                        <div className="text-xs font-medium text-slate-500 mt-0.5">
                          {payer.name} が立替 • {isPartial ? <span className="text-orange-500 font-bold">{exp.targets.length}人(対象限定)</span> : `${exp.targets.length}人で割り勘`}
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="font-bold text-slate-900 text-lg">{formatCurrency(exp.amount)}</div>
                      {!isClosed && <ChevronRight size={20} className="text-slate-300" />}
                    </div>
                  </Card>
                );
              })}
              <div className="h-16"></div>
            </div>
          )}

          {activeTab === 'members' && (
            <div className="space-y-4">
              <Card className="p-0 overflow-hidden">
                {currentEvent.members.map(mid => {
                  const m = MOCK_USERS.find(u => u.id === mid);
                  return (
                    <div key={mid} className="p-4 border-b border-slate-50 flex items-center justify-between last:border-0">
                      <div className="flex items-center gap-3">
                        <Avatar url={m.avatar} name={m.name} />
                        <span className="font-bold text-slate-700">{m.name}</span>
                      </div>
                      {mid === currentEvent.ownerId && (
                        <span className="text-xs font-bold bg-slate-100 text-slate-500 px-2.5 py-1 rounded-full">管理者</span>
                      )}
                    </div>
                  )
                })}
              </Card>

              <div className="grid grid-cols-2 gap-3">
                <Button variant="secondary" onClick={handleCopyLink}>
                  <LinkIcon size={18} />
                  招待リンク
                </Button>
                <Button variant="secondary">
                  <QrCode size={18} />
                  QRコード
                </Button>
              </div>
            </div>
          )}

        </div>

        {activeTab === 'expenses' && isOpen && (
          <button
            onClick={goToCreateExpense}
            className="absolute bottom-6 right-6 bg-teal-600 hover:bg-teal-700 text-white p-4 rounded-full shadow-xl shadow-teal-200 active:scale-90 transition-all z-30"
          >
            <Plus size={28} strokeWidth={2.5} />
          </button>
        )}
      </div>
    );
  };

  const PaymentModal = () => {
    if (!paymentModalData) return null;
    const { toUser, amount, eventId, fromId, bulkItems } = paymentModalData;

    const handleConfirm = () => {
      if (bulkItems) {
        bulkItems.forEach(item => {
          updateSettlementStatus(item.eventId, fromId, toUser.id, 'PENDING');
        });
      } else {
        updateSettlementStatus(eventId, fromId, toUser.id, 'PENDING');
      }
      setPaymentModalData(null);
    };

    return (
      <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-[60] flex items-center justify-center p-4 animate-in fade-in duration-200">
        <div className="bg-white w-full max-w-sm rounded-3xl p-6 shadow-2xl animate-in zoom-in-95 duration-200">
          <div className="flex justify-between items-start mb-6">
            <h3 className="text-xl font-bold text-slate-900">支払い情報の確認</h3>
            <button onClick={() => setPaymentModalData(null)} className="p-1 bg-slate-100 rounded-full text-slate-500 hover:bg-slate-200 transition-colors"><X size={20} /></button>
          </div>

          <div className="text-center mb-8">
            <Avatar url={toUser.avatar} name={toUser.name} size="lg" className="w-20 h-20 mb-3 mx-auto shadow-lg" />
            <div className="font-bold text-slate-900 text-lg">{toUser.name} さんへ送金</div>
            <div className="text-4xl font-bold text-teal-600 mt-2 tracking-tight">{formatCurrency(amount)}</div>
            {bulkItems && <div className="text-xs font-bold text-slate-400 mt-2 bg-slate-100 inline-block px-3 py-1 rounded-full">※{bulkItems.length}件のイベントを一括精算</div>}
          </div>

          <div className="space-y-4 mb-8 bg-slate-50 p-5 rounded-2xl text-sm border border-slate-100">
            <div className="flex flex-col gap-1.5">
              <span className="text-slate-400 font-bold text-xs uppercase tracking-wider">PayPay ID</span>
              <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100">
                <span className="font-mono font-bold text-slate-700">{toUser.paymentInfo?.paypay || '未設定'}</span>
                {toUser.paymentInfo?.paypay && <Copy size={16} className="text-teal-600 cursor-pointer" />}
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-slate-400 font-bold text-xs uppercase tracking-wider">銀行口座</span>
              <div className="flex justify-between items-center bg-white p-3 rounded-xl border border-slate-100">
                <span className="font-mono font-bold text-slate-700 text-xs">{toUser.paymentInfo?.bank || '未設定'}</span>
                {toUser.paymentInfo?.bank && <Copy size={16} className="text-teal-600 cursor-pointer" />}
              </div>
            </div>
          </div>

          <Button
            onClick={handleConfirm}
            className="w-full py-4 text-lg shadow-lg shadow-teal-200"
          >
            送金したので完了する
          </Button>
          <p className="text-center text-xs font-medium text-slate-400 mt-4">送金後にボタンを押してください</p>
        </div>
      </div>
    );
  };

  const ExpenseFormScreen = () => {
    const editMode = !!selectedExpenseId;
    const initialData = editMode ? expenses.find(e => e.id === selectedExpenseId) : null;

    const [title, setTitle] = useState(editMode ? initialData.title : '');
    const [amount, setAmount] = useState(editMode ? initialData.amount : '');
    const [payerId, setPayerId] = useState(editMode ? initialData.payerId : currentUser.id);
    const [targetIds, setTargetIds] = useState(editMode ? initialData.targets : currentEvent.members);

    const toggleTarget = (mid) => {
      if (targetIds.includes(mid)) {
        if (targetIds.length > 1) {
          setTargetIds(targetIds.filter(id => id !== mid));
        }
      } else {
        setTargetIds([...targetIds, mid]);
      }
    };

    const handleSubmit = (e) => {
      e.preventDefault();
      if (!title || !amount) return;

      const numAmount = parseInt(amount);

      if (editMode) {
        let changes = [];
        if (initialData.amount !== numAmount) changes.push(`金額: ${formatCurrency(initialData.amount)} → ${formatCurrency(numAmount)}`);
        if (initialData.title !== title) changes.push(`内容: ${initialData.title} → ${title}`);
        if (initialData.payerId !== payerId) {
          const oldPayer = MOCK_USERS.find(u => u.id === initialData.payerId)?.name;
          const newPayer = MOCK_USERS.find(u => u.id === payerId)?.name;
          changes.push(`支払者: ${oldPayer} → ${newPayer}`);
        }
        if (JSON.stringify(initialData.targets.sort()) !== JSON.stringify(targetIds.sort())) {
          changes.push(`対象メンバーを変更`);
        }

        if (changes.length === 0) changes.push('変更なし');

        handleUpdateExpense({
          ...initialData,
          title,
          amount: numAmount,
          payerId,
          targets: targetIds,
        }, changes.join(' / '));

      } else {
        const newExpense = {
          id: `ex${Date.now()}`,
          eventId: currentEvent.id,
          title,
          amount: numAmount,
          payerId,
          targets: targetIds,
          createdAt: new Date().toISOString(),
          history: []
        };
        handleAddExpense(newExpense);
      }
    };

    return (
      <div className="bg-slate-50 min-h-screen flex flex-col animate-in slide-in-from-bottom duration-300">
        <div className="bg-white/80 backdrop-blur-md px-4 py-3 flex items-center gap-3 shadow-sm sticky top-0 z-40 border-b border-gray-100">
          <button onClick={() => setView('EVENT_DETAIL')} className="p-2 hover:bg-slate-100 rounded-full transition-colors">
            <ChevronLeft className="text-slate-600" size={24} />
          </button>
          <h2 className="font-bold text-lg text-slate-900">{editMode ? '支出を編集' : '支出を追加'}</h2>
        </div>

        <div className="flex-1 overflow-y-auto p-5 pb-24 space-y-6">
          <form id="expense-form" onSubmit={handleSubmit} className="space-y-6">
            <Card className="space-y-5 p-6 shadow-md">
              <div>
                <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">金額</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 text-xl font-bold">¥</span>
                  <input
                    type="number"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="0"
                    className="w-full pl-10 pr-4 py-4 text-3xl font-bold text-slate-900 bg-slate-50 border-2 border-transparent rounded-xl focus:bg-white focus:border-teal-500 focus:ring-0 outline-none transition-all placeholder:text-slate-300"
                    autoFocus={!editMode}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">内容</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例：二次会、タクシー代"
                  className="w-full px-4 py-3 text-lg font-medium bg-slate-50 border-2 border-transparent rounded-xl focus:bg-white focus:border-teal-500 focus:ring-0 outline-none transition-all"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">支払った人</label>
                <div className="relative">
                  <select
                    value={payerId}
                    onChange={(e) => setPayerId(e.target.value)}
                    className="w-full px-4 py-3 bg-slate-50 border-2 border-transparent rounded-xl appearance-none focus:bg-white focus:border-teal-500 focus:ring-0 outline-none transition-all font-bold text-slate-700"
                  >
                    {currentEvent.members.map(mid => {
                      const m = MOCK_USERS.find(u => u.id === mid);
                      return <option key={mid} value={mid}>{m.name}</option>;
                    })}
                  </select>
                  <ChevronRight className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 rotate-90" size={20} />
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex justify-between items-center mb-4">
                <span className="font-bold text-slate-500 text-sm uppercase tracking-wider">対象メンバー ({targetIds.length}人)</span>
                <button type="button" onClick={() => setTargetIds(currentEvent.members)} className="text-xs text-teal-600 font-bold hover:bg-teal-50 px-2 py-1 rounded transition-colors">全員選択</button>
              </div>
              <div className="space-y-2">
                {currentEvent.members.map(mid => {
                  const m = MOCK_USERS.find(u => u.id === mid);
                  const isSelected = targetIds.includes(mid);
                  return (
                    <div
                      key={mid}
                      onClick={() => toggleTarget(mid)}
                      className={cn("flex items-center justify-between p-3 rounded-xl cursor-pointer transition-all active:scale-[0.98]", isSelected ? 'bg-teal-50 border border-teal-100' : 'bg-slate-50 border border-transparent')}
                    >
                      <div className="flex items-center gap-3">
                        <Avatar url={m.avatar} name={m.name} size="sm" />
                        <span className={cn("text-sm font-bold", isSelected ? 'text-teal-900' : 'text-slate-500')}>{m.name}</span>
                      </div>
                      {isSelected ? <CheckSquare className="text-teal-600" size={22} /> : <Square className="text-slate-300" size={22} />}
                    </div>
                  );
                })}
              </div>
            </Card>
          </form>

          {editMode && initialData.history && initialData.history.length > 0 && (
            <div className="mt-8 px-2">
              <div className="flex items-center gap-2 mb-4 text-slate-400">
                <History size={16} />
                <span className="text-xs font-bold uppercase tracking-wider">編集履歴</span>
              </div>
              <div className="space-y-4 relative before:absolute before:left-[5px] before:top-2 before:bottom-0 before:w-0.5 before:bg-slate-200">
                {initialData.history.map((log) => {
                  const editor = MOCK_USERS.find(u => u.id === log.editorId);
                  return (
                    <div key={log.id} className="relative pl-6">
                      <div className="absolute left-0 top-1.5 w-3 h-3 bg-slate-300 rounded-full border-2 border-slate-50"></div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="font-bold text-slate-600 text-xs">{editor?.name}</span>
                        <span className="text-[10px] text-slate-400 font-medium">{new Date(log.date).toLocaleString()}</span>
                      </div>
                      <div className="text-xs text-slate-500 bg-white p-2 rounded-lg border border-slate-100 shadow-sm">{log.details}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="p-4 bg-white border-t border-gray-100 sticky bottom-0 z-40 safe-area-pb">
          <Button
            type="submit"
            form="expense-form"
            className={cn("w-full py-4 text-lg shadow-lg", !title || !amount ? 'bg-slate-200 text-slate-400 shadow-none' : 'shadow-teal-200')}
            disabled={!title || !amount}
          >
            {editMode ? '変更を保存' : '登録する'}
          </Button>
        </div>
      </div>
    );
  };

  const CreateEventScreen = () => {
    const [title, setTitle] = useState('');
    return (
      <div className="bg-slate-50 min-h-screen p-5 animate-in slide-in-from-right duration-300">
        <div className="flex items-center gap-3 mb-8">
          <button onClick={goHome} className="p-2 bg-white rounded-full shadow-sm hover:bg-slate-50 transition-colors"><ChevronLeft size={24} className="text-slate-600" /></button>
          <h2 className="font-bold text-2xl text-slate-900">新規イベント</h2>
        </div>
        <Card className="space-y-6 p-6">
          <div>
            <label className="block text-xs font-bold text-slate-400 mb-2 uppercase tracking-wider">イベント名</label>
            <input
              className="w-full px-4 py-3 text-lg font-medium bg-slate-50 border-2 border-transparent rounded-xl focus:bg-white focus:border-teal-500 focus:ring-0 outline-none transition-all"
              placeholder="例：夏のBBQ"
              value={title}
              onChange={e => setTitle(e.target.value)}
              autoFocus
            />
          </div>
          <Button
            onClick={() => handleCreateEvent({
              id: `e${Date.now()}`,
              title: title || '新しいイベント',
              date: new Date().toISOString().split('T')[0],
              memo: 'メモなし',
              members: ['u1', 'u2', 'u3'],
              ownerId: currentUser.id,
              status: 'OPEN'
            })}
            className="w-full py-3.5 text-lg shadow-lg shadow-teal-200"
          >
            作成して開始
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-slate-50 relative overflow-hidden">
      <div
        className="absolute inset-0 pointer-events-none opacity-80 blur-3xl"
        style={{ background: APP_BACKGROUND }}
      />
      <div className="relative max-w-md mx-auto min-h-screen overflow-hidden flex flex-col font-sans text-slate-900 shadow-2xl">
        <UserSwitcher />

        <div className={cn("flex-1 bg-slate-50", view === 'EVENT_DETAIL' ? 'overflow-hidden' : 'overflow-y-auto scroll-smooth')}>
          {view === 'HOME' && <HomeScreen />}
          {view === 'EVENT_DETAIL' && <EventDetailScreen />}
          {view === 'EXPENSE_FORM' && <ExpenseFormScreen />}
          {view === 'CREATE_EVENT' && <CreateEventScreen />}
          {view === 'FRIENDS' && <FriendsScreen />}
          {view === 'NOTIFICATIONS' && <NotificationsScreen />}
        </div>

        <PaymentModal />

        {(view === 'HOME' || view === 'FRIENDS' || view === 'NOTIFICATIONS') && (
          <div className="bg-white/90 backdrop-blur-md border-t border-gray-200 px-8 py-3 flex justify-between items-center sticky bottom-0 safe-area-pb z-40">
            <button onClick={goHome} className={cn("flex flex-col items-center transition-colors", view === 'HOME' ? 'text-teal-600' : 'text-slate-300 hover:text-slate-500')}>
              <Home size={26} strokeWidth={view === 'HOME' ? 2.5 : 2} />
              <span className="text-[10px] font-bold mt-1">ホーム</span>
            </button>
            <button onClick={goFriends} className={cn("flex flex-col items-center transition-colors", view === 'FRIENDS' ? 'text-teal-600' : 'text-slate-300 hover:text-slate-500')}>
              <Users size={26} strokeWidth={view === 'FRIENDS' ? 2.5 : 2} />
              <span className="text-[10px] font-bold mt-1">友達</span>
            </button>
            <button onClick={() => alert('設定画面は未実装です')} className="flex flex-col items-center text-slate-300 hover:text-slate-500 transition-colors">
              <Settings size={26} />
              <span className="text-[10px] font-bold mt-1">設定</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
