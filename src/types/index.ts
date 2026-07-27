export type Stance = 'agree' | 'disagree' | 'neutral';
export type RoomMode = 'stance' | 'barometer';

export interface Opinion {
  id: string;
  stance?: Stance; // optional for barometer mode
  rating?: number; // 1-5 for barometer mode
  comment: string;
  name?: string;
  timestamp: number;
}

export interface StudentInfo {
  id: string;      // 内部ID (Firebaseのキー等)
  number: string;  // 出席番号
  name: string;    // 氏名
}

export interface RoomSession {
  settings: {
    isAnonymous: boolean;
    theme?: string;
    mode: RoomMode;
  };
  students: Record<string, StudentInfo>;
  opinions: Record<string, Opinion>;
}
