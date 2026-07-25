'use client';

import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { Opinion, Stance } from '@/types';

interface OpinionContextType {
  opinions: Opinion[];
  addOpinion: (stance: Stance, comment: string) => void;
  resetOpinions: () => void;
  addSampleData: () => void;
}

const OpinionContext = createContext<OpinionContextType | undefined>(undefined);

export function OpinionProvider({ children }: { children: ReactNode }) {
  const [opinions, setOpinions] = useState<Opinion[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('value-cross-opinions');
    if (saved) {
      try {
        setOpinions(JSON.parse(saved));
      } catch (e) {
        console.error('Failed to parse opinions from local storage', e);
      }
    }
    setIsLoaded(true);
  }, []);

  useEffect(() => {
    if (isLoaded) {
      localStorage.setItem('value-cross-opinions', JSON.stringify(opinions));
    }
  }, [opinions, isLoaded]);

  const addOpinion = (stance: Stance, comment: string) => {
    const newOpinion: Opinion = {
      id: Date.now().toString() + Math.random().toString(36).substring(7),
      stance,
      comment,
      timestamp: Date.now(),
    };
    setOpinions((prev) => [...prev, newOpinion]);
  };

  const resetOpinions = () => {
    if (confirm('すべての意見をリセットしてもよろしいですか？')) {
      setOpinions([]);
    }
  };

  const addSampleData = () => {
    const samples: Opinion[] = [
      { id: '1', stance: 'agree', comment: 'ルールは守るべきだから。', timestamp: Date.now() - 10000 },
      { id: '2', stance: 'agree', comment: 'みんなが困るから賛成です。', timestamp: Date.now() - 9000 },
      { id: '3', stance: 'disagree', comment: '例外もあると思うので反対です。', timestamp: Date.now() - 8000 },
      { id: '4', stance: 'disagree', comment: 'もっと良い方法があるはず。', timestamp: Date.now() - 7000 },
      { id: '5', stance: 'neutral', comment: '状況によるのでどちらとも言えない。', timestamp: Date.now() - 6000 },
      { id: '6', stance: 'neutral', comment: '情報が足りなくて判断できない。', timestamp: Date.now() - 5000 },
      { id: '7', stance: 'agree', comment: '安全第一で考えるべき。', timestamp: Date.now() - 4000 },
      { id: '8', stance: 'disagree', comment: '自由が制限されるのは良くない。', timestamp: Date.now() - 3000 },
    ];
    setOpinions((prev) => [...prev, ...samples]);
  };

  return (
    <OpinionContext.Provider value={{ opinions, addOpinion, resetOpinions, addSampleData }}>
      {children}
    </OpinionContext.Provider>
  );
}

export function useOpinions() {
  const context = useContext(OpinionContext);
  if (context === undefined) {
    throw new Error('useOpinions must be used within an OpinionProvider');
  }
  return context;
}
