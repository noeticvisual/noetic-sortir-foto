import { PhotoItem } from '../types';

export const PRESET_ALBUMS: { id: string; name: string; count: number; photos: PhotoItem[] }[] = [
  {
    id: 'wedding-grand',
    name: 'Pernikahan Elegan & Akad (24 Foto)',
    count: 24,
    photos: [
      {
        id: 'wed-1',
        name: 'WED_001_Ring_Exchange.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1511285560929-80b456fea0bc?auto=format&fit=crop&w=2000&q=90',
        size: '8.4 MB',
        selected: true,
        favorite: true,
        clientNote: 'Fokus ke detail cincin & senyum mempelai'
      },
      {
        id: 'wed-2',
        name: 'WED_002_Bride_Portrait.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1544078751-58fee2d8a03b?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1544078751-58fee2d8a03b?auto=format&fit=crop&w=2000&q=90',
        size: '9.1 MB',
        selected: true,
        favorite: true,
        clientNote: 'Tolong retouch halus di area bayangan bawah mata'
      },
      {
        id: 'wed-3',
        name: 'WED_003_Sunset_Silhouette.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=90',
        size: '8.7 MB',
        selected: true,
        favorite: false,
        clientNote: 'Bagus untuk halaman pembuka album'
      },
      {
        id: 'wed-4',
        name: 'WED_004_Pelaminan_Dekor.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1583939003579-730e3918a45a?auto=format&fit=crop&w=2000&q=90',
        size: '10.2 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-5',
        name: 'WED_005_First_Dance_Love.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1509927083803-4bd519298ac4?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1509927083803-4bd519298ac4?auto=format&fit=crop&w=2000&q=90',
        size: '7.9 MB',
        selected: true,
        favorite: true,
        clientNote: 'Tone warna dibuat cinematic hangat'
      },
      {
        id: 'wed-6',
        name: 'WED_006_Groom_Preparation.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=2000&q=90',
        size: '6.8 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-7',
        name: 'WED_007_Bouquet_Toss.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1520854221256-17451cc331bf?auto=format&fit=crop&w=2000&q=90',
        size: '8.3 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-8',
        name: 'WED_008_Happy_Couple.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1515934751635-c81c6bc9a2d8?auto=format&fit=crop&w=2000&q=90',
        size: '9.4 MB',
        selected: true,
        favorite: false,
        clientNote: 'Tolong hilangkan pantulan orang di background kiri'
      },
      {
        id: 'wed-9',
        name: 'WED_009_Romantic_Walk.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=2000&q=90',
        size: '8.1 MB',
        selected: true,
        favorite: true,
        clientNote: 'Cantik banget, wajib cetak kanvas 24RP'
      },
      {
        id: 'wed-10',
        name: 'WED_010_Table_Decor_Details.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1532712938310-34cb3982ef74?auto=format&fit=crop&w=2000&q=90',
        size: '7.5 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-11',
        name: 'WED_011_Intimate_Vows.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1606800052052-a08af7148866?auto=format&fit=crop&w=2000&q=90',
        size: '9.2 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-12',
        name: 'WED_012_Family_Moments.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1519225421980-715cb0215aed?auto=format&fit=crop&w=2000&q=90',
        size: '10.1 MB',
        selected: true,
        favorite: false,
        clientNote: 'Foto keluarga besar'
      },
      {
        id: 'wed-13',
        name: 'WED_013_Cake_Cutting.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1535295972055-1c762f4483e5?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1535295972055-1c762f4483e5?auto=format&fit=crop&w=2000&q=90',
        size: '8.0 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-14',
        name: 'WED_014_Bride_Shoes_Detail.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1543163521-1bf539c55dd2?auto=format&fit=crop&w=2000&q=90',
        size: '7.2 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-15',
        name: 'WED_015_Wedding_Car_Departure.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=2000&q=90',
        size: '8.6 MB',
        selected: true,
        favorite: false,
        clientNote: 'Tambahkan efek hitam putih monokrom'
      },
      {
        id: 'wed-16',
        name: 'WED_016_Sungkeman_Haru.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1522673607200-164d1b6ce486?auto=format&fit=crop&w=2000&q=90',
        size: '9.3 MB',
        selected: true,
        favorite: true,
        clientNote: 'Momen sangat menyentuh dengan orang tua'
      },
      {
        id: 'wed-17',
        name: 'WED_017_Bride_Veil_Magic.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1502637098811-fa9526d2b659?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1502637098811-fa9526d2b659?auto=format&fit=crop&w=2000&q=90',
        size: '8.8 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-18',
        name: 'WED_018_Guests_Cheers.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?auto=format&fit=crop&w=2000&q=90',
        size: '8.5 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-19',
        name: 'WED_019_Night_Sparkler.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=2000&q=90',
        size: '9.9 MB',
        selected: true,
        favorite: true,
        clientNote: 'Percikan kembang api malam hari'
      },
      {
        id: 'wed-20',
        name: 'WED_020_Final_Farewell.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1529636798458-92182e662485?auto=format&fit=crop&w=2000&q=90',
        size: '8.4 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-21',
        name: 'WED_021_Wedding_Invitation_Detail.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1513151233558-d860c5398176?auto=format&fit=crop&w=2000&q=90',
        size: '6.7 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-22',
        name: 'WED_022_Groom_Watch_Cufflinks.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1522335789203-aabd1fc54bc9?auto=format&fit=crop&w=2000&q=90',
        size: '7.1 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-23',
        name: 'WED_023_Candlelight_Dinner.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=2000&q=90',
        size: '8.2 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'wed-24',
        name: 'WED_024_Happy_Tears.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=2000&q=90',
        size: '7.8 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      }
    ]
  },
  {
    id: 'prewedding-casual',
    name: 'Prewedding Casual & Beach (12 Foto)',
    count: 12,
    photos: [
      {
        id: 'prewed-1',
        name: 'PRE_001_Beach_Sunset.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1519741497674-611481863552?auto=format&fit=crop&w=2000&q=90',
        size: '7.5 MB',
        selected: true,
        favorite: true,
        clientNote: 'Warna langit senja diperjelas'
      },
      {
        id: 'prewed-2',
        name: 'PRE_002_Forest_Pathway.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1465495976277-4387d4b0b4c6?auto=format&fit=crop&w=2000&q=90',
        size: '8.3 MB',
        selected: true,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'prewed-3',
        name: 'PRE_003_Cafe_Laughter.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=2000&q=90',
        size: '6.9 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      },
      {
        id: 'prewed-4',
        name: 'PRE_004_Vintage_Car.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1511795409834-ef04bbd61622?auto=format&fit=crop&w=2000&q=90',
        size: '9.0 MB',
        selected: true,
        favorite: true,
        clientNote: 'Tone vintage 90-an'
      }
    ]
  },
  {
    id: 'studio-graduation',
    name: 'Wisuda & Studio Portrait (10 Foto)',
    count: 10,
    photos: [
      {
        id: 'grad-1',
        name: 'GRAD_001_Toga_Senyum.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=2000&q=90',
        size: '6.5 MB',
        selected: true,
        favorite: true,
        clientNote: 'Foto close-up ijazah'
      },
      {
        id: 'grad-2',
        name: 'GRAD_002_Studio_Bersama_Ortu.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=2000&q=90',
        size: '7.8 MB',
        selected: true,
        favorite: false,
        clientNote: 'Foto bareng mama papa'
      },
      {
        id: 'grad-3',
        name: 'GRAD_003_Lempar_Topi.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=2000&q=90',
        size: '8.1 MB',
        selected: true,
        favorite: true,
        clientNote: 'Wajib masuk kanvas 16RP'
      },
      {
        id: 'grad-4',
        name: 'GRAD_004_Medali_Cumlaude.jpg',
        thumbnailUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=800&q=80',
        fullUrl: 'https://images.unsplash.com/photo-1507679799987-c73779587ccf?auto=format&fit=crop&w=2000&q=90',
        size: '7.2 MB',
        selected: false,
        favorite: false,
        clientNote: ''
      }
    ]
  }
];
