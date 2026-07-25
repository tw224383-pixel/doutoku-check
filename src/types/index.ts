export type Stance = 'agree' | 'disagree' | 'neutral';

export interface Opinion {
  id: string;
  stance: Stance;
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
  };
  students: Record<string, StudentInfo>;
  opinions: Record<string, Opinion>;
}
