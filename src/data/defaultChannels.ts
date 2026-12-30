import { Channel } from '../types/sports';
import { POSTER_ASSETS } from '../utils/streamUtils';

export const DEFAULT_CHANNELS: Channel[] = [
  {
    id: 'ch-cricket-demo',
    name: 'ক্রিকেট স্টেডিয়াম ফিড (ডেমো HLS)',
    category: 'cricket',
    language: 'বাংলা / HD',
    poster: POSTER_ASSETS.cricket,
    description: 'অ্যাডাপ্টিভ HLS স্ট্রিমিং টেস্ট ফিড — আপনার আসল .m3u8 বা YouTube Live লিংক দিয়ে পরিবর্তন বা নতুন চ্যানেল যোগ করতে পারবেন।',
    isDemo: true,
    isFavorite: true,
    servers: [
      {
        id: 'srv-cricket-1',
        label: 'সার্ভার ১ (Mux HLS)',
        url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
        type: 'hls',
      },
      {
        id: 'srv-cricket-2',
        label: 'সার্ভার ২ (Apple HLS)',
        url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8',
        type: 'hls',
      },
    ],
  },
  {
    id: 'ch-football-demo',
    name: 'ফুটবল এরিনা HD (ডেমো HLS)',
    category: 'football',
    language: 'ইংরেজি / 1080p',
    poster: POSTER_ASSETS.football,
    description: 'হাই-বিটরেট HLS স্ট্রিম প্রিভিউ — কোয়ালিটি সুইচার এবং মাল্টি-সার্ভার সাপোর্টসহ।',
    isDemo: true,
    isFavorite: false,
    servers: [
      {
        id: 'srv-fb-1',
        label: 'প্রধান সার্ভার (Unified HLS)',
        url: 'https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8',
        type: 'hls',
      },
      {
        id: 'srv-fb-2',
        label: 'ব্যাকআপ সার্ভার (Mux)',
        url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
        type: 'hls',
      },
    ],
  },
  {
    id: 'ch-studio-demo',
    name: 'স্পোর্টস অ্যানালিসিস স্টুডিও (ডেমো)',
    category: 'sports',
    language: 'মাল্টি-অডিও',
    poster: POSTER_ASSETS.sports,
    description: 'স্টুডিও ব্রডকাস্ট প্লেয়ার ডেমো — থিয়েটার মোড ও পিকচার-ইন-পিকচার সাপোর্ট।',
    isDemo: true,
    isFavorite: false,
    servers: [
      {
        id: 'srv-studio-1',
        label: 'সার্ভার ১ (Apple fMP4)',
        url: 'https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8',
        type: 'hls',
      },
    ],
  },
  {
    id: 'ch-indoor-demo',
    name: 'ইনডোর চ্যাম্পিয়নশিপ কোর্ট (ডেমো)',
    category: 'indoor',
    language: 'HD ফিড',
    poster: POSTER_ASSETS.indoor,
    description: 'ব্যাডমিন্টন, বাস্কেটবল ও ইনডোর খেলার জন্য লো-লেটেন্সি প্লেয়ার ফিড।',
    isDemo: true,
    isFavorite: false,
    servers: [
      {
        id: 'srv-indoor-1',
        label: 'সার্ভার ১ (HLS)',
        url: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
        type: 'hls',
      },
    ],
  },
];
