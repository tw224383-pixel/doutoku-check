'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { db } from '@/lib/firebase';
import { ref, set, onValue, remove, update } from 'firebase/database';
import { StudentInfo, Opinion, RoomSession, Stance, RoomMode } from '@/types';
import { QRCodeSVG } from 'qrcode.react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend, BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts';
import { RefreshCcw, Settings, Users, ArrowLeft, Maximize, X, Download, Edit3 } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { toPng } from 'html-to-image';

// Helper for word cloud
const generateWordCloud = (opinions: Opinion[]) => {
  const text = opinions.map((o) => o.comment).join(' ');
  const words = text.match(/[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF]{2,}/g) || [];
  const counts: Record<string, number> = {};
  words.forEach(w => {
    if (!['だから', 'ですね', 'ます', 'です', 'ある', 'ない', '思う', '考える', 'について'].includes(w)) {
      counts[w] = (counts[w] || 0) + 1;
    }
  });
  return Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([text, value]) => ({ text, value }));
};

const STANCE_CONFIG = {
  agree: { label: '賛成', color: '#10b981', bgColor: 'bg-emerald-50', borderColor: 'border-emerald-200' },
  neutral: { label: 'どちらともいえない', color: '#64748b', bgColor: 'bg-slate-50', borderColor: 'border-slate-200' },
  disagree: { label: '反対', color: '#f43f5e', bgColor: 'bg-rose-50', borderColor: 'border-rose-200' },
};

export default function TeacherPage() {
  // Setup State
  const [roomCode, setRoomCode] = useState<string | null>(null);
  const [isAnonymous, setIsAnonymous] = useState(true);
  const [roster, setRoster] = useState<StudentInfo[]>([]);
  const [newStudent, setNewStudent] = useState({ number: '', name: '' });
  const [isQrExpanded, setIsQrExpanded] = useState(false);
  const [roomMode, setRoomMode] = useState<RoomMode>('stance');
  
  // Dashboard Enhancements State
  const [expandedSection, setExpandedSection] = useState<'pie' | 'wordcloud' | Stance | 'bar-1' | 'bar-2' | 'bar-3' | 'bar-4' | 'bar-5' | null>(null);
  const dashboardRef = useRef<HTMLDivElement>(null);
  const [themeInput, setThemeInput] = useState('');
  const [isExporting, setIsExporting] = useState(false);

  // Dashboard State (Firebase)
  const [session, setSession] = useState<RoomSession | null>(null);

  // Load roster from LocalStorage
  useEffect(() => {
    const saved = localStorage.getItem('honne-canvas-roster');
    if (saved) {
      try { setRoster(JSON.parse(saved)); } catch (e) { console.error(e); }
    }
  }, []);

  const saveRoster = (newRoster: StudentInfo[]) => {
    setRoster(newRoster);
    localStorage.setItem('honne-canvas-roster', JSON.stringify(newRoster));
  };

  const handleAddStudent = () => {
    if (newStudent.number && newStudent.name) {
      const s: StudentInfo = { id: Date.now().toString(), number: newStudent.number, name: newStudent.name };
      saveRoster([...roster, s].sort((a, b) => parseInt(a.number) - parseInt(b.number)));
      setNewStudent({ number: '', name: '' });
    }
  };

  const handleRemoveStudent = (id: string) => {
    saveRoster(roster.filter(s => s.id !== id));
  };

  const createRoom = async () => {
    const code = Math.floor(1000 + Math.random() * 9000).toString();
    const studentsRecord: Record<string, StudentInfo> = {};
    roster.forEach(s => { studentsRecord[s.id] = s; });

    const newSession: RoomSession = {
      settings: { isAnonymous, mode: roomMode },
      students: studentsRecord,
      opinions: {}
    };

    try {
      await set(ref(db, `rooms/${code}`), newSession);
      setRoomCode(code);
    } catch (e) {
      console.error('Failed to create room in Firebase', e);
      alert('ルームの作成に失敗しました。Firebaseの設定を確認してください。');
    }
  };

  // Firebase listener
  useEffect(() => {
    if (!roomCode) return;
    const roomRef = ref(db, `rooms/${roomCode}`);
    const unsubscribe = onValue(roomRef, (snapshot) => {
      if (snapshot.exists()) {
        setSession(snapshot.val() as RoomSession);
      } else {
        setSession(null);
      }
    });
    return () => unsubscribe();
  }, [roomCode]);

  const endSession = async () => {
    if (confirm('ルームを終了してよろしいですか？すべてのデータが削除されます。')) {
      if (roomCode) {
        await remove(ref(db, `rooms/${roomCode}`));
      }
      setRoomCode(null);
      setSession(null);
    }
  };

  // Theme Sync
  useEffect(() => {
    if (session?.settings?.theme !== undefined) {
      setThemeInput(session.settings.theme);
    }
  }, [session?.settings?.theme]);

  const handleThemeBlur = async () => {
    if (roomCode) {
      await update(ref(db, `rooms/${roomCode}/settings`), { theme: themeInput });
    }
  };

  // Export Image
  const exportImage = useCallback(() => {
    if (dashboardRef.current === null) return;
    setIsExporting(true);
    
    // Some elements (like full screen buttons) should be hidden during export.
    // We add a specific class to the wrapper during export if needed, or rely on html-to-image filter,
    // but the simplest way is to use a specific container for export.
    toPng(dashboardRef.current, { cacheBust: true, backgroundColor: '#f1f5f9' }) // bg-slate-100
      .then((dataUrl) => {
        const link = document.createElement('a');
        const dateStr = new Date().toLocaleDateString('ja-JP').replace(/\//g, '-');
        const themeStr = themeInput ? `_${themeInput}` : '';
        link.download = `ホンネキャンバス_${dateStr}${themeStr}.png`;
        link.href = dataUrl;
        link.click();
      })
      .catch((err) => {
        console.error('Failed to export image', err);
        alert('画像の保存に失敗しました。');
      })
      .finally(() => {
        setIsExporting(false);
      });
  }, [dashboardRef, themeInput]);

  if (!roomCode) {
    return (
      <div className="min-h-screen bg-slate-50 p-6 flex flex-col items-center">
        <div className="w-full max-w-3xl bg-white rounded-2xl shadow-sm border border-slate-200 p-8">
          <Link href="/" className="inline-flex items-center text-blue-600 hover:underline mb-6">
            <ArrowLeft size={16} className="mr-1" /> トップへ戻る
          </Link>
          <h1 className="text-3xl font-bold text-slate-800 mb-8 flex items-center gap-2">
            <Settings className="text-blue-600" />
            授業の準備
          </h1>

          <div className="space-y-8">
            <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
              <h2 className="text-xl font-bold mb-4">1. 授業モードの選択</h2>
              <div className="flex flex-col sm:flex-row gap-4">
                <label className={cn("flex-1 p-4 rounded-xl border-2 cursor-pointer transition-all", roomMode === 'stance' ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50')}>
                  <div className="flex items-center gap-2 mb-2">
                    <input type="radio" checked={roomMode === 'stance'} onChange={() => setRoomMode('stance')} className="w-5 h-5 text-blue-600" />
                    <span className="font-bold text-lg">賛成・反対モード</span>
                  </div>
                  <p className="text-sm text-slate-500 ml-7">「賛成」「反対」「どちらともいえない」の3択で意見を集めます。</p>
                </label>
                <label className={cn("flex-1 p-4 rounded-xl border-2 cursor-pointer transition-all", roomMode === 'barometer' ? 'border-blue-500 bg-blue-50' : 'border-slate-200 bg-white hover:bg-slate-50')}>
                  <div className="flex items-center gap-2 mb-2">
                    <input type="radio" checked={roomMode === 'barometer'} onChange={() => setRoomMode('barometer')} className="w-5 h-5 text-blue-600" />
                    <span className="font-bold text-lg">バロメーター (1〜5) モード</span>
                  </div>
                  <p className="text-sm text-slate-500 ml-7">「全くそう思わない(1)」〜「とてもそう思う(5)」の5段階で意見を集めます。</p>
                </label>
              </div>
            </div>

            <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
              <h2 className="text-xl font-bold mb-4">2. 投稿モードの設定</h2>
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isAnonymous}
                  onChange={(e) => setIsAnonymous(e.target.checked)}
                  className="w-6 h-6 text-blue-600 rounded border-slate-300 focus:ring-blue-500"
                />
                <span className="text-lg text-slate-700">
                  匿名で投稿させる（チェックを外すと記名モードになります）
                </span>
              </label>
            </div>

            <div className={cn("bg-slate-50 p-6 rounded-xl border border-slate-200 transition-opacity", isAnonymous ? "opacity-50" : "opacity-100")}>
              <h2 className="text-xl font-bold mb-4 flex items-center gap-2">
                <Users className="text-slate-600" />
                3. 名簿の登録 (記名モード用)
              </h2>
              <div className="flex gap-4 mb-4">
                <input
                  type="number"
                  placeholder="出席番号"
                  value={newStudent.number}
                  onChange={e => setNewStudent({...newStudent, number: e.target.value})}
                  className="w-24 p-2 border rounded"
                  disabled={isAnonymous}
                />
                <input
                  type="text"
                  placeholder="氏名"
                  value={newStudent.name}
                  onChange={e => setNewStudent({...newStudent, name: e.target.value})}
                  className="flex-1 p-2 border rounded"
                  disabled={isAnonymous}
                />
                <button
                  onClick={handleAddStudent}
                  disabled={isAnonymous || !newStudent.number || !newStudent.name}
                  className="px-4 py-2 bg-slate-800 text-white rounded hover:bg-slate-700 disabled:opacity-50"
                >
                  追加
                </button>
              </div>
              <div className="max-h-48 overflow-y-auto border border-slate-200 rounded bg-white">
                {roster.map(s => (
                  <div key={s.id} className="flex justify-between items-center p-2 border-b last:border-0 hover:bg-slate-50">
                    <span>{s.number}番 : {s.name}</span>
                    <button onClick={() => handleRemoveStudent(s.id)} className="text-red-500 hover:text-red-700 text-sm" disabled={isAnonymous}>削除</button>
                  </div>
                ))}
                {roster.length === 0 && <div className="p-4 text-center text-slate-400">名簿が登録されていません</div>}
              </div>
            </div>

            <button
              onClick={createRoom}
              className="w-full py-4 bg-blue-600 hover:bg-blue-700 text-white text-xl font-bold rounded-xl shadow-md transition-colors"
            >
              ルームを作成して開始する
            </button>
          </div>
        </div>
      </div>
    );
  }

  // DASHBOARD RENDER
  if (!session) return <div className="p-8 text-center">読み込み中...</div>;

  const opinionsList = Object.values(session.opinions || {});
  const isBarometer = session.settings.mode === 'barometer';

  // Stance stats
  const stats = {
    agree: opinionsList.filter(o => o.stance === 'agree').length,
    neutral: opinionsList.filter(o => o.stance === 'neutral').length,
    disagree: opinionsList.filter(o => o.stance === 'disagree').length,
  };
  const chartData = [
    { name: '賛成', value: stats.agree, color: STANCE_CONFIG.agree.color },
    { name: 'どちらともいえない', value: stats.neutral, color: STANCE_CONFIG.neutral.color },
    { name: '反対', value: stats.disagree, color: STANCE_CONFIG.disagree.color },
  ].filter(d => d.value > 0);

  // Barometer stats
  const barometerStats = {
    1: opinionsList.filter(o => o.rating === 1).length,
    2: opinionsList.filter(o => o.rating === 2).length,
    3: opinionsList.filter(o => o.rating === 3).length,
    4: opinionsList.filter(o => o.rating === 4).length,
    5: opinionsList.filter(o => o.rating === 5).length,
  };
  const barometerData = [
    { name: '1', count: barometerStats[1] },
    { name: '2', count: barometerStats[2] },
    { name: '3', count: barometerStats[3] },
    { name: '4', count: barometerStats[4] },
    { name: '5', count: barometerStats[5] },
  ];
  const totalRating = opinionsList.reduce((acc, o) => acc + (o.rating || 0), 0);
  const validRatingCount = opinionsList.filter(o => o.rating).length;
  const averageRating = validRatingCount > 0 ? (totalRating / validRatingCount).toFixed(1) : '0.0';

  const wordCloudData = generateWordCloud(opinionsList);
  
  // URLを動的に生成（GitHub Pagesなどのサブディレクトリ構成でも確実に動くようにする）
  let joinUrl = '';
  if (typeof window !== 'undefined') {
    const currentUrl = window.location.href.split('?')[0]; // クエリパラメータを除外
    joinUrl = currentUrl.replace('/teacher', '/student') + `?room=${roomCode}`;
  }

  const renderPieChart = () => (
    <div className="w-full h-full min-h-[250px] flex-1">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={chartData} cx="50%" cy="50%" innerRadius="40%" outerRadius="70%" paddingAngle={5} dataKey="value" label>
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );

  const renderBarChart = () => (
    <div className="w-full h-full min-h-[250px] flex flex-col">
      <div className="text-center mb-2">
        <span className="text-sm text-slate-500 font-bold">平均値: </span>
        <span className="text-4xl font-black text-blue-600">{averageRating}</span>
      </div>
      <div className="flex-1 mt-4">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={barometerData} margin={{ top: 20, right: 30, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="name" tick={{fontSize: 18, fontWeight: 'bold'}} />
            <YAxis allowDecimals={false} />
            <Tooltip cursor={{fill: '#f1f5f9'}} />
            <Bar dataKey="count" fill="#3b82f6" radius={[6, 6, 0, 0]} label={{ position: 'top', fontWeight: 'bold', fontSize: 16 }}>
              {barometerData.map((entry, index) => (
                <Cell key={`cell-${index}`} fill={['#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e'][index]} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );

  const renderWordCloud = () => (
    <div className="flex-1 flex flex-wrap items-center justify-center gap-4 p-4">
      {wordCloudData.length > 0 ? (
        wordCloudData.map((word, i) => (
          <span
            key={i}
            style={{ fontSize: `${Math.max(1.5, word.value * 1.2 + 1.5)}rem`, opacity: Math.max(0.5, 1 - i * 0.05) }}
            className="font-bold text-blue-600 transition-all hover:scale-110 cursor-default"
          >
            {word.text}
          </span>
        ))
      ) : <div className="text-slate-400">データがありません</div>}
    </div>
  );

  const renderStanceColumn = (stance: Stance) => (
    <div className="p-4 flex-1 overflow-y-auto space-y-4">
      {opinionsList
        .filter(o => o.stance === stance)
        .sort((a, b) => b.timestamp - a.timestamp)
        .map((opinion) => (
          <div key={opinion.id} className="bg-white p-4 rounded-xl shadow-sm border border-black/5 relative animate-in fade-in slide-in-from-bottom-4 duration-500">
            {!session.settings.isAnonymous && opinion.name && (
              <div className="font-bold text-sm text-blue-700 mb-1">{opinion.name}</div>
            )}
            <p className="text-slate-700 text-lg font-medium">{opinion.comment}</p>
            <div className="text-xs text-slate-400 mt-2 text-right">
              {new Date(opinion.timestamp).toLocaleTimeString('ja-JP')}
            </div>
          </div>
        ))}
      {stats[stance] === 0 && (
        <div className="text-center text-slate-400 py-8 text-sm">意見がありません</div>
      )}
    </div>
  );

  const renderRatingColumn = (rating: 1|2|3|4|5) => {
    const list = opinionsList.filter(o => o.rating === rating).sort((a, b) => b.timestamp - a.timestamp);
    const color = ['#ef4444', '#f97316', '#eab308', '#84cc16', '#22c55e'][rating - 1];
    return (
      <div className="p-4 flex-1 overflow-y-auto space-y-4">
        {list.map((opinion) => (
          <div key={opinion.id} className="bg-white p-4 rounded-xl shadow-sm border-2 relative animate-in fade-in slide-in-from-bottom-4 duration-500" style={{borderColor: color + '40'}}>
            {!session.settings.isAnonymous && opinion.name && (
              <div className="font-bold text-sm text-blue-700 mb-1">{opinion.name}</div>
            )}
            <p className="text-slate-700 text-lg font-medium">{opinion.comment}</p>
            <div className="text-xs text-slate-400 mt-2 text-right">
              {new Date(opinion.timestamp).toLocaleTimeString('ja-JP')}
            </div>
          </div>
        ))}
        {list.length === 0 && (
          <div className="text-center text-slate-400 py-8 text-sm">意見がありません</div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col relative">
      {/* 画面上部の固定ヘッダー (エクスポート対象外) */}
      <header className="flex flex-col sm:flex-row justify-between items-center gap-6 bg-white p-4 sm:p-6 shadow-sm border-b border-slate-200 z-10 sticky top-0">
        <div className="flex items-center gap-6 w-full sm:w-auto">
          <div className="text-center shrink-0">
            <div className="text-xs font-bold text-slate-500 mb-1">ルーム</div>
            <div className="text-3xl font-extrabold tracking-widest text-blue-700 bg-blue-50 px-4 py-1.5 rounded-xl border border-blue-100">
              {roomCode}
            </div>
          </div>
          <div 
            className="flex flex-col items-center p-2 bg-white rounded-xl shadow-sm border border-slate-200 relative group cursor-pointer shrink-0" 
            onClick={() => setIsQrExpanded(true)}
            title="クリックして拡大"
          >
            {joinUrl && <QRCodeSVG value={joinUrl} size={64} level="M" />}
            <div className="absolute inset-0 bg-black/60 text-white rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <Maximize size={24} />
            </div>
          </div>
          {/* テーマ入力 */}
          <div className="flex-1 min-w-[200px]">
            <label className="text-xs font-bold text-slate-500 flex items-center gap-1 mb-1">
              <Edit3 size={12} /> 本日のテーマ (自動保存)
            </label>
            <input
              type="text"
              placeholder="例：SNSの使い方について"
              value={themeInput}
              onChange={(e) => setThemeInput(e.target.value)}
              onBlur={handleThemeBlur}
              className="w-full text-xl sm:text-2xl font-bold p-2 border-b-2 border-slate-300 bg-transparent focus:outline-none focus:border-blue-600 transition-colors"
            />
          </div>
        </div>
        
        <div className="flex gap-3 shrink-0 flex-wrap justify-end">
          <div className="px-3 py-2 bg-slate-100 text-slate-700 rounded-lg font-bold flex items-center text-sm">
            {session.settings.isAnonymous ? '匿名' : '記名'}
          </div>
          <button 
            onClick={exportImage} 
            disabled={isExporting}
            className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg font-bold transition-colors disabled:opacity-50 shadow-sm"
          >
            {isExporting ? <RefreshCcw size={18} className="animate-spin" /> : <Download size={18} />}
            画像保存
          </button>
          <button onClick={endSession} className="flex items-center gap-2 px-4 py-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg font-bold transition-colors">
            <RefreshCcw size={18} /> 終了
          </button>
        </div>
      </header>

      {/* エクスポート対象エリア */}
      <div ref={dashboardRef} className="flex-1 flex flex-col p-4 sm:p-8 bg-slate-100 gap-6">
        
        {/* 画像保存時に見出しとしてテーマを出すための隠し要素 (普段は非表示、エクスポート時のみ見えるレイアウトにするのは難しいので、テーマ入力欄を上部に置くか、そのまま保存する) */}
        {/* 実装として、dashboardRef内の上部にテーマを静的に表示します */}
        {themeInput && (
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 text-center mb-2">
            <h2 className="text-sm font-bold text-blue-600 mb-1">本日のテーマ</h2>
            <h1 className="text-3xl font-black text-slate-800">{themeInput}</h1>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* グラフ */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col group relative">
            <div className="flex justify-between items-center mb-4 border-b pb-2">
              <h2 className="text-lg font-bold text-slate-700">割合 (計: {opinionsList.length}件)</h2>
              <button onClick={() => setExpandedSection('pie')} className="text-slate-400 hover:text-blue-600 transition-colors p-1" title="全画面表示">
                <Maximize size={18} />
              </button>
            </div>
            {opinionsList.length > 0 ? (isBarometer ? renderBarChart() : renderPieChart()) : <div className="flex-1 flex items-center justify-center text-slate-400">データがありません</div>}
          </div>

          {/* ワードクラウド */}
          <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 lg:col-span-2 flex flex-col relative">
            <div className="flex justify-between items-center mb-4 border-b pb-2">
              <h2 className="text-lg font-bold text-slate-700">頻出キーワード</h2>
              <button onClick={() => setExpandedSection('wordcloud')} className="text-slate-400 hover:text-blue-600 transition-colors p-1" title="全画面表示">
                <Maximize size={18} />
              </button>
            </div>
            {renderWordCloud()}
          </div>
        </div>

        {/* 意見一覧 */}
        {isBarometer ? (
          <div className="grid grid-cols-1 md:grid-cols-5 gap-4 flex-1 min-h-[400px]">
            {([1, 2, 3, 4, 5] as const).map((r) => {
              const colors = [
                { color: '#ef4444', bg: 'bg-red-50', border: 'border-red-200' },
                { color: '#f97316', bg: 'bg-orange-50', border: 'border-orange-200' },
                { color: '#eab308', bg: 'bg-yellow-50', border: 'border-yellow-200' },
                { color: '#84cc16', bg: 'bg-lime-50', border: 'border-lime-200' },
                { color: '#22c55e', bg: 'bg-green-50', border: 'border-green-200' },
              ][r - 1];
              return (
                <div key={r} className={`rounded-2xl border ${colors.border} ${colors.bg} overflow-hidden flex flex-col relative`}>
                  <div className={`p-4 border-b ${colors.border} font-bold flex justify-between items-center`} style={{ color: colors.color }}>
                    <span className="text-2xl font-black">{r} <span className="text-sm font-bold">({barometerStats[r as 1|2|3|4|5]})</span></span>
                    <button onClick={() => setExpandedSection(`bar-${r}` as any)} className="opacity-70 hover:opacity-100 transition-opacity p-1" title="全画面表示">
                      <Maximize size={18} />
                    </button>
                  </div>
                  <div className="flex-1 overflow-hidden flex flex-col">
                    {renderRatingColumn(r as 1|2|3|4|5)}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 min-h-[400px]">
            {(['agree', 'neutral', 'disagree'] as const).map((stance) => (
              <div key={stance} className={`rounded-2xl border ${STANCE_CONFIG[stance].borderColor} ${STANCE_CONFIG[stance].bgColor} overflow-hidden flex flex-col relative`}>
                <div className={`p-4 border-b ${STANCE_CONFIG[stance].borderColor} font-bold flex justify-between items-center`} style={{ color: STANCE_CONFIG[stance].color }}>
                  <span className="text-lg">{STANCE_CONFIG[stance].label} ({stats[stance]})</span>
                  <button onClick={() => setExpandedSection(stance)} className="opacity-70 hover:opacity-100 transition-opacity p-1" title="全画面表示">
                    <Maximize size={18} />
                  </button>
                </div>
                <div className="flex-1 overflow-hidden flex flex-col">
                  {renderStanceColumn(stance)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* QRコード全画面モーダル */}
      {isQrExpanded && (
        <div 
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center p-4 animate-in fade-in duration-200"
          onClick={() => setIsQrExpanded(false)}
        >
          <button 
            className="absolute top-6 right-6 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 p-4 rounded-full transition-colors"
            onClick={() => setIsQrExpanded(false)}
          >
            <X size={32} />
          </button>
          <div 
            className="bg-white p-8 sm:p-12 rounded-3xl flex flex-col items-center shadow-2xl scale-100 animate-in zoom-in-95 duration-200" 
            onClick={e => e.stopPropagation()}
          >
            <h2 className="text-3xl font-bold text-slate-800 mb-8">ルームへ参加する</h2>
            {joinUrl && <QRCodeSVG value={joinUrl} size={400} level="M" includeMargin={true} />}
            <div className="text-xl text-slate-600 mt-8 font-mono font-bold bg-slate-100 px-6 py-4 rounded-xl select-all text-center max-w-full overflow-hidden text-ellipsis">
              {joinUrl}
            </div>
            <p className="mt-8 text-slate-500 text-lg font-medium">スマホやタブレットのカメラで読み取ってください</p>
          </div>
        </div>
      )}

      {/* 各セクション全画面モーダル */}
      {expandedSection && (
        <div 
          className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-sm flex flex-col items-center justify-center p-4 sm:p-12 animate-in fade-in duration-200"
          onClick={() => setExpandedSection(null)}
        >
          <button 
            className="absolute top-6 right-6 text-white/70 hover:text-white bg-white/10 hover:bg-white/20 p-4 rounded-full transition-colors z-10"
            onClick={() => setExpandedSection(null)}
          >
            <X size={32} />
          </button>
          
          <div 
            className="bg-white w-full h-full max-w-7xl rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-200"
            onClick={e => e.stopPropagation()}
          >
            {expandedSection === 'pie' && (
              <div className="flex-1 flex flex-col p-8">
                <h2 className="text-3xl font-bold text-slate-800 mb-8 border-b pb-4">全体の割合 (計: {opinionsList.length}件)</h2>
                {opinionsList.length > 0 ? (isBarometer ? renderBarChart() : renderPieChart()) : <div className="flex-1 flex items-center justify-center text-slate-400 text-2xl">データがありません</div>}
              </div>
            )}

            {expandedSection === 'wordcloud' && (
              <div className="flex-1 flex flex-col p-8">
                <h2 className="text-3xl font-bold text-slate-800 mb-8 border-b pb-4">頻出キーワード</h2>
                <div className="flex-1 flex items-center justify-center">
                  {renderWordCloud()}
                </div>
              </div>
            )}

            {(expandedSection === 'agree' || expandedSection === 'neutral' || expandedSection === 'disagree') && (
              <div className={`flex-1 flex flex-col bg-white overflow-hidden`}>
                <div 
                  className={`p-6 border-b-4 ${STANCE_CONFIG[expandedSection].borderColor} ${STANCE_CONFIG[expandedSection].bgColor}`}
                >
                  <h2 className="text-4xl font-black text-center" style={{ color: STANCE_CONFIG[expandedSection].color }}>
                    {STANCE_CONFIG[expandedSection].label} ({stats[expandedSection]})
                  </h2>
                </div>
                <div className="flex-1 overflow-hidden bg-slate-50 p-4 sm:p-8">
                   {renderStanceColumn(expandedSection)}
                </div>
              </div>
            )}

            {expandedSection?.startsWith('bar-') && (
              (() => {
                const r = parseInt(expandedSection.split('-')[1]) as 1|2|3|4|5;
                const colors = [
                  { color: '#ef4444', bg: 'bg-red-50', border: 'border-red-200' },
                  { color: '#f97316', bg: 'bg-orange-50', border: 'border-orange-200' },
                  { color: '#eab308', bg: 'bg-yellow-50', border: 'border-yellow-200' },
                  { color: '#84cc16', bg: 'bg-lime-50', border: 'border-lime-200' },
                  { color: '#22c55e', bg: 'bg-green-50', border: 'border-green-200' },
                ][r - 1];
                return (
                  <div className={`flex-1 flex flex-col bg-white overflow-hidden`}>
                    <div 
                      className={`p-6 border-b-4 ${colors.border} ${colors.bg}`}
                    >
                      <h2 className="text-4xl font-black text-center" style={{ color: colors.color }}>
                        {r} ({barometerStats[r]})
                      </h2>
                    </div>
                    <div className="flex-1 overflow-hidden bg-slate-50 p-4 sm:p-8">
                       {renderRatingColumn(r)}
                    </div>
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}
    </div>
  );
}
