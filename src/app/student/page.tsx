'use client';

import { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { db } from '@/lib/firebase';
import { ref, get, set } from 'firebase/database';
import { RoomSession, Stance, StudentInfo, RoomMode } from '@/types';
import { cn } from '@/lib/utils';
import { ThumbsUp, ThumbsDown, HelpCircle, Send, ArrowRight, User } from 'lucide-react';
import Link from 'next/link';

function StudentFlow() {
  const searchParams = useSearchParams();
  const initialRoom = searchParams.get('room') || '';

  // Steps: 'JOIN' -> 'LOGIN' -> 'VOTE' -> 'DONE'
  const [step, setStep] = useState<'JOIN' | 'LOGIN' | 'VOTE' | 'DONE'>('JOIN');
  
  const [roomCode, setRoomCode] = useState(initialRoom);
  const [session, setSession] = useState<RoomSession | null>(null);
  const [selectedStudent, setSelectedStudent] = useState<StudentInfo | null>(null);

  // Form State
  const [stance, setStance] = useState<Stance | null>(null);
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (initialRoom) {
      handleJoin(initialRoom);
    }
  }, [initialRoom]);

  const handleJoin = async (code: string) => {
    if (!code) return;
    try {
      const snapshot = await get(ref(db, `rooms/${code}`));
      if (snapshot.exists()) {
        setSession(snapshot.val());
        setRoomCode(code);
        setStep('LOGIN');
      } else {
        alert('無効なルーム番号です。');
      }
    } catch (e) {
      console.error(e);
      alert('エラーが発生しました。');
    }
  };

  const handleLoginSubmit = () => {
    if (!session?.settings.isAnonymous && !selectedStudent) {
      alert('自分の名前を選択してください。');
      return;
    }
    setStep('VOTE');
  };

  const handleVoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const isBarometer = session?.settings.mode === 'barometer';
    if (!comment.trim()) return;
    if (isBarometer && !rating) return;
    if (!isBarometer && !stance) return;

    setIsSubmitting(true);
    const opinionId = Date.now().toString() + Math.random().toString(36).substring(7);
    const name = session?.settings.isAnonymous ? '匿名' : selectedStudent?.name;

    const payload: any = {
      id: opinionId,
      comment,
      name,
      timestamp: Date.now()
    };
    if (isBarometer) {
      payload.rating = rating;
    } else {
      payload.stance = stance;
    }

    try {
      await set(ref(db, `rooms/${roomCode}/opinions/${opinionId}`), payload);
      setStep('DONE');
    } catch (e) {
      console.error(e);
      alert('送信に失敗しました。');
    } finally {
      setIsSubmitting(false);
    }
  };

  const stances = [
    { id: 'agree' as Stance, label: '賛成', icon: <ThumbsUp size={32} />, color: 'bg-emerald-100 text-emerald-700 border-emerald-300' },
    { id: 'neutral' as Stance, label: 'どちらともいえない', icon: <HelpCircle size={32} />, color: 'bg-slate-100 text-slate-700 border-slate-300' },
    { id: 'disagree' as Stance, label: '反対', icon: <ThumbsDown size={32} />, color: 'bg-rose-100 text-rose-700 border-rose-300' },
  ];

  if (step === 'JOIN') {
    return (
      <div className="flex flex-col items-center justify-center p-8 space-y-6">
        <h2 className="text-2xl font-bold">ルームに参加する</h2>
        <input 
          type="number" 
          placeholder="4桁のルーム番号" 
          value={roomCode}
          onChange={e => setRoomCode(e.target.value)}
          className="w-full max-w-xs text-center text-3xl font-bold tracking-widest p-4 border-2 border-slate-300 rounded-xl focus:ring-4 focus:ring-blue-500 text-black bg-white placeholder:text-slate-400 placeholder:font-normal"
        />
        <button onClick={() => handleJoin(roomCode)} className="px-8 py-4 bg-blue-600 text-white font-bold rounded-full flex items-center gap-2 hover:bg-blue-700">
          入室する <ArrowRight size={20}/>
        </button>
      </div>
    );
  }

  if (step === 'LOGIN') {
    if (session?.settings.isAnonymous) {
      return (
        <div className="flex flex-col items-center justify-center p-8 space-y-6 text-center">
          <h2 className="text-3xl font-bold text-black">このルームは「匿名」です</h2>
          <p className="text-slate-800 font-medium text-lg">名前を入力せずに意見を投稿できます。</p>
          <button onClick={() => setStep('VOTE')} className="px-8 py-4 bg-blue-600 text-white font-bold rounded-full">
            意見入力へ進む
          </button>
        </div>
      );
    }

    const students = Object.values(session?.students || {}).sort((a, b) => parseInt(a.number) - parseInt(b.number));
    
    return (
      <div className="flex flex-col items-center justify-center p-8 space-y-6 w-full max-w-md mx-auto">
        <h2 className="text-2xl font-bold text-black">自分の名前を選択してください</h2>
        <div className="w-full max-h-64 overflow-y-auto border-2 border-slate-300 rounded-xl bg-white">
          {students.map(s => (
            <button
              key={s.id}
              onClick={() => setSelectedStudent(s)}
              className={cn("w-full p-4 text-left border-b last:border-0 hover:bg-blue-50 transition-colors", selectedStudent?.id === s.id ? "bg-blue-100" : "")}
            >
              <span className="inline-block w-8 text-slate-500 font-bold">{s.number}.</span> 
              <span className="text-black font-bold text-xl">{s.name}</span>
            </button>
          ))}
          {students.length === 0 && <div className="p-4 text-center">名簿がありません</div>}
        </div>
        <button onClick={handleLoginSubmit} disabled={!selectedStudent} className="w-full py-4 bg-blue-600 text-white font-bold rounded-full disabled:opacity-50">
          決定
        </button>
      </div>
    );
  }

  if (step === 'VOTE') {
    return (
      <form onSubmit={handleVoteSubmit} className="p-6 sm:p-12 space-y-10 w-full max-w-2xl mx-auto bg-white rounded-3xl shadow-xl mt-8">
        <div className="flex justify-between items-center mb-6 border-b-2 border-slate-200 pb-4">
          <span className="font-bold text-black text-lg">ルーム: {roomCode}</span>
          <span className="flex items-center gap-2 bg-slate-200 px-4 py-1.5 rounded-full text-black font-bold">
            <User size={18}/> {session?.settings.isAnonymous ? '匿名' : selectedStudent?.name}
          </span>
        </div>

        {session?.settings.theme && (
          <div className="bg-blue-50 border-2 border-blue-200 rounded-2xl p-6 text-center shadow-sm">
            <h3 className="text-sm font-bold text-blue-600 mb-2">本日のテーマ</h3>
            <p className="text-3xl font-black text-slate-900 leading-snug">{session.settings.theme}</p>
          </div>
        )}
        
        <div className="space-y-4">
          <label className="block text-2xl font-black text-black text-center">
            1. {session?.settings.mode === 'barometer' ? 'あなたの考えは？' : 'あなたの立場は？'}
          </label>
          
          {session?.settings.mode === 'barometer' ? (
            <div className="flex flex-col gap-2 max-w-xl mx-auto w-full">
              <div className="flex justify-between text-sm font-bold text-slate-500 px-2 mb-2">
                <span>全くそう思わない</span>
                <span>とてもそう思う</span>
              </div>
              <div className="flex justify-between gap-2 sm:gap-4">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setRating(num)}
                    className={cn(
                      'flex-1 py-4 sm:py-6 rounded-2xl border-2 transition-all duration-200 text-3xl font-black flex flex-col items-center justify-center hover:opacity-100',
                      rating === num 
                        ? 'bg-blue-600 text-white border-blue-600 shadow-md scale-110 opacity-100' 
                        : 'bg-white text-blue-600 border-blue-200 opacity-70 hover:bg-blue-50'
                    )}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {stances.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStance(s.id)}
                  className={cn(
                    'flex flex-col items-center justify-center p-6 rounded-2xl border-2 transition-all duration-200 hover:opacity-100',
                    s.color,
                    stance === s.id ? 'ring-4 ring-offset-2 ring-blue-500 scale-105 border-transparent shadow-md opacity-100' : 'opacity-70'
                  )}
                >
                  <div className="mb-3">{s.icon}</div>
                  <span className="font-bold text-lg">{s.label}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <label htmlFor="comment" className="block text-2xl font-black text-black text-center">
            2. その理由を教えてください
          </label>
          <textarea
            id="comment"
            rows={4}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="理由や意見を書いてください..."
            className="w-full p-5 rounded-2xl border-2 border-slate-300 bg-white text-xl text-black font-bold focus:ring-4 focus:ring-blue-500/20 focus:border-blue-500 resize-none outline-none placeholder:text-slate-400 placeholder:font-normal shadow-inner"
          />
        </div>

        <button
          type="submit"
          disabled={isSubmitting || (session?.settings.mode === 'barometer' ? !rating : !stance) || !comment.trim()}
          className="w-full flex items-center justify-center gap-3 py-5 px-8 rounded-full bg-blue-600 text-white text-xl font-bold disabled:opacity-50"
        >
          {isSubmitting ? '送信中...' : '意見を送信する'}
          {!isSubmitting && <Send size={24} />}
        </button>
      </form>
    );
  }

  if (step === 'DONE') {
    return (
      <div className="flex flex-col items-center justify-center p-12 text-center space-y-6 max-w-lg mx-auto bg-white rounded-3xl shadow-xl mt-12">
        <div className="w-20 h-20 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center">
          <ThumbsUp size={40} />
        </div>
        <h2 className="text-3xl font-bold text-slate-800">送信完了！</h2>
        <p className="text-slate-600 text-lg">あなたの意見が共有されました。<br/>前の画面（先生の画面）を見てみましょう。</p>
        <Link href="/" className="mt-8 text-blue-600 hover:underline">トップへ戻る</Link>
      </div>
    );
  }

  return null;
}

export default function StudentPage() {
  return (
    <main className="flex-1 flex flex-col bg-slate-50 min-h-screen">
      <Suspense fallback={<div className="p-8 text-center">読み込み中...</div>}>
        <StudentFlow />
      </Suspense>
    </main>
  );
}
