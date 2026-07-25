'use client';

import Link from 'next/link';
import { User, Users } from 'lucide-react';

export default function LandingPage() {
  return (
    <main className="flex-1 flex flex-col items-center justify-center p-6 sm:p-12">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-xl overflow-hidden border border-slate-100">
        <div className="p-8 sm:p-12 bg-slate-900 text-white text-center">
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mb-4">ホンネ・キャンバス</h1>
          <p className="text-slate-300 text-lg">クラスの意見をリアルタイムで共有しよう</p>
        </div>

        <div className="p-8 sm:p-12 space-y-8">
          <h2 className="text-2xl font-bold text-center text-slate-800">あなたはどちらですか？</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
            <Link
              href="/teacher"
              className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-slate-200 bg-slate-50 hover:bg-blue-50 hover:border-blue-300 transition-all group"
            >
              <div className="bg-blue-100 text-blue-600 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform">
                <User size={40} />
              </div>
              <span className="font-bold text-xl text-slate-800">先生（教員用）</span>
              <span className="text-sm text-slate-500 mt-2 text-center">ルームを作成し、<br/>みんなの意見を集計します</span>
            </Link>

            <Link
              href="/student"
              className="flex flex-col items-center justify-center p-8 rounded-2xl border-2 border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 transition-all group"
            >
              <div className="bg-emerald-100 text-emerald-600 p-4 rounded-full mb-4 group-hover:scale-110 transition-transform">
                <Users size={40} />
              </div>
              <span className="font-bold text-xl text-slate-800">児童・生徒用</span>
              <span className="text-sm text-slate-500 mt-2 text-center">ルームに参加し、<br/>自分の意見を投稿します</span>
            </Link>
          </div>
        </div>
      </div>
    </main>
  );
}
