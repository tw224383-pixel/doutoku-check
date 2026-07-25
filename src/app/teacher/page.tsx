'use client';

import { useState, useEffect } from 'react';
import { db } from '@/lib/firebase';
import { ref, set, onValue, remove } from 'firebase/database';
import { StudentInfo, Opinion, RoomSession } from '@/types';
import { QRCodeSVG } from 'qrcode.react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import { RefreshCcw, Settings, Users, ArrowLeft, Maximize, X } from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';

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
      settings: { isAnonymous },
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
              <h2 className="text-xl font-bold mb-4">1. 投稿モードの設定</h2>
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
                2. 名簿の登録 (記名モード用)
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
  const wordCloudData = generateWordCloud(opinionsList);
  
  // URLを動的に生成（GitHub Pagesなどのサブディレクトリ構成でも確実に動くようにする）
  let joinUrl = '';
  if (typeof window !== 'undefined') {
    const currentUrl = window.location.href.split('?')[0]; // クエリパラメータを除外
    joinUrl = currentUrl.replace('/teacher', '/student') + `?room=${roomCode}`;
  }

  return (
    <div className="min-h-screen bg-slate-100 p-4 sm:p-8 flex flex-col">
      <header className="flex flex-col sm:flex-row justify-between items-center mb-8 gap-6 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
        <div className="flex items-center gap-8">
          <div className="text-center">
            <div className="text-sm font-bold text-slate-500 mb-1">ルーム番号</div>
            <div className="text-4xl font-extrabold tracking-widest text-blue-700 bg-blue-50 px-6 py-2 rounded-xl border border-blue-100">
              {roomCode}
            </div>
          </div>
          <div 
            className="flex flex-col items-center p-2 bg-white rounded-xl shadow-sm border border-slate-100 relative group cursor-pointer" 
            onClick={() => setIsQrExpanded(true)}
            title="クリックして拡大"
          >
            {joinUrl && <QRCodeSVG value={joinUrl} size={100} level="M" />}
            <div className="text-xs text-slate-500 mt-2 font-mono truncate max-w-[150px]">{joinUrl}</div>
            <div className="absolute inset-0 bg-black/60 text-white rounded-xl opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
              <Maximize size={32} />
            </div>
          </div>
        </div>
        
        <div className="flex gap-4">
          <div className="px-4 py-2 bg-slate-100 text-slate-700 rounded-lg font-medium flex items-center">
            モード: {session.settings.isAnonymous ? '匿名' : '記名'}
          </div>
          <button onClick={endSession} className="flex items-center gap-2 px-4 py-2 bg-red-100 hover:bg-red-200 text-red-700 rounded-lg font-medium transition-colors">
            <RefreshCcw size={18} /> ルーム終了
          </button>
        </div>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 mb-8">
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 flex flex-col items-center">
          <h2 className="text-lg font-bold text-slate-700 mb-4 w-full border-b pb-2">割合 (計: {opinionsList.length}件)</h2>
          {opinionsList.length > 0 ? (
            <div className="w-full h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} cx="50%" cy="50%" innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {chartData.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center text-slate-400">データがありません</div>
          )}
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200 lg:col-span-2 flex flex-col">
          <h2 className="text-lg font-bold text-slate-700 mb-4 border-b pb-2">頻出キーワード</h2>
          <div className="flex-1 flex flex-wrap items-center justify-center gap-4 p-4">
            {wordCloudData.length > 0 ? (
              wordCloudData.map((word, i) => (
                <span
                  key={i}
                  style={{ fontSize: `${Math.max(1, word.value * 0.8 + 1)}rem`, opacity: Math.max(0.4, 1 - i * 0.05) }}
                  className="font-bold text-blue-600 transition-all hover:scale-110 cursor-default"
                >
                  {word.text}
                </span>
              ))
            ) : <div className="text-slate-400">データがありません</div>}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1">
        {(['agree', 'neutral', 'disagree'] as const).map((stance) => (
          <div key={stance} className={`rounded-2xl border ${STANCE_CONFIG[stance].borderColor} ${STANCE_CONFIG[stance].bgColor} overflow-hidden flex flex-col`}>
            <div className={`p-4 border-b ${STANCE_CONFIG[stance].borderColor} font-bold text-center`} style={{ color: STANCE_CONFIG[stance].color }}>
              {STANCE_CONFIG[stance].label} ({stats[stance]})
            </div>
            <div className="p-4 flex-1 overflow-y-auto space-y-4 max-h-[600px]">
              {opinionsList
                .filter(o => o.stance === stance)
                .sort((a, b) => b.timestamp - a.timestamp)
                .map((opinion) => (
                  <div key={opinion.id} className="bg-white p-4 rounded-xl shadow-sm border border-black/5 relative animate-in fade-in slide-in-from-bottom-4 duration-500">
                    {!session.settings.isAnonymous && opinion.name && (
                      <div className="font-bold text-sm text-blue-700 mb-1">{opinion.name}</div>
                    )}
                    <p className="text-slate-700">{opinion.comment}</p>
                    <div className="text-[10px] text-slate-400 mt-2 text-right">
                      {new Date(opinion.timestamp).toLocaleTimeString('ja-JP')}
                    </div>
                  </div>
                ))}
              {stats[stance] === 0 && (
                <div className="text-center text-slate-400 py-8 text-sm">意見がありません</div>
              )}
            </div>
          </div>
        ))}
      </div>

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
    </div>
  );
}
