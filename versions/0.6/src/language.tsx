import type { Lane } from "./player";
import { additionalTranslations } from "./languageStrings";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export const LANGUAGES = [
  { id: "zh-TW", label: "繁中" }, { id: "en", label: "EN" },
  { id: "ja", label: "日本語" }, { id: "hi", label: "हिन्दी" },
] as const;
export type Language = (typeof LANGUAGES)[number]["id"];

const translations: Record<string, readonly [string, string, string]> = {
  "完整競賽會自動縮放到所選秒數。": ["The full race fits the selected duration.", "全対戦を指定した長さに収めます。", "पूरी दौड़ चुनी अवधि में दिखाई जाएगी।"],
  "場排序": ["sorts", "件のソート", "सॉर्ट"],
  "請輸入 1～30 秒的整數。": ["Enter a whole number from 1 to 30 seconds.", "1～30秒の整数を入力してください。", "1 से 30 सेकंड की पूर्ण संख्या डालें।"],
  "視覺主題": [
    "Theme",
    "テーマ",
    "थीम"
  ],
  "語言": [
    "Language",
    "言語",
    "भाषा"
  ],
  "字體大小": [
    "Text size",
    "文字サイズ",
    "अक्षर आकार"
  ],
  "小": [
    "Small",
    "小",
    "छोटा"
  ],
  "中": [
    "Medium",
    "中",
    "मध्यम"
  ],
  "大": [
    "Large",
    "大",
    "बड़ा"
  ],
  "實驗場": [
    "Arena",
    "実験場",
    "अखाड़ा"
  ],
  "學習筆記": [
    "Notes",
    "学習ノート",
    "अध्ययन नोट्स"
  ],
  "版本更新": [
    "Updates",
    "更新履歴",
    "अपडेट"
  ],
  "快捷鍵": [
    "Shortcuts",
    "ショートカット",
    "शॉर्टकट"
  ],
  "比較模式": [
    "Comparison mode",
    "比較モード",
    "तुलना मोड"
  ],
  "1 對 1": [
    "Duel",
    "対戦",
    "1 बनाम 1"
  ],
  "多人比較": [
    "Multi-race",
    "多人数比較",
    "बहु-तुलना"
  ],
  "分布矩陣": [
    "Matrix",
    "分布マトリクス",
    "वितरण मैट्रिक्स"
  ],
  "雙演算法競技場": [
    "Sorting Duel",
    "アルゴリズム対戦",
    "दो एल्गोरिदम की दौड़"
  ],
  "選擇比較組合": [
    "Choose two sorts",
    "対戦の組合せ",
    "दो सॉर्ट चुनें"
  ],
  "左側演算法": [
    "Left algorithm",
    "左のアルゴリズム",
    "बायाँ एल्गोरिदम"
  ],
  "右側演算法": [
    "Right algorithm",
    "右のアルゴリズム",
    "दायाँ एल्गोरिदम"
  ],
  "排序法設定": [
    "Sort selection",
    "ソート選択",
    "सॉर्ट चयन"
  ],
  "開始競賽": [
    "Start race",
    "対戦開始",
    "दौड़ शुरू"
  ],
  "暫停競賽": [
    "Pause race",
    "一時停止",
    "दौड़ रोकें"
  ],
  "繼續競賽": [
    "Resume race",
    "対戦再開",
    "दौड़ जारी रखें"
  ],
  "再比一次": [
    "Race again",
    "再対戦",
    "फिर दौड़ें"
  ],
  "影片生成": [
    "Make video",
    "動画を作る",
    "वीडियो बनाएँ"
  ],
  "設定": [
    "Settings",
    "設定",
    "सेटिंग"
  ],
  "單步": [
    "Step",
    "１ステップ",
    "एक कदम"
  ],
  "色彩主題": [
    "Color themes",
    "カラーテーマ",
    "रंग थीम"
  ],
  "世界節慶": [
    "World festivals",
    "世界の祭り",
    "विश्व त्योहार"
  ],
  "薄荷實驗室": [
    "Mint lab",
    "ミントラボ",
    "मिंट लैब"
  ],
  "珊瑚日落": [
    "Coral sunset",
    "コーラルの夕日",
    "मूंगा सूर्यास्त"
  ],
  "深海玻璃": [
    "Ocean glass",
    "深海ガラス",
    "समुद्री काँच"
  ],
  "極光夜空": [
    "Aurora night",
    "オーロラの夜",
    "ऑरोरा रात"
  ],
  "農曆新年 · 燈籠": [
    "Lunar New Year",
    "旧正月・提灯",
    "चंद्र नववर्ष"
  ],
  "日本花見 · 櫻吹雪": [
    "Hanami · blossoms",
    "花見・桜吹雪",
    "हनामी · फूल"
  ],
  "排燈節 · 光之盛典": [
    "Diwali · lights",
    "ディーワーリー・灯り",
    "दीवाली · रोशनी"
  ],
  "侯麗節 · 彩粉": [
    "Holi · colors",
    "ホーリー・色粉",
    "होली · रंग"
  ],
  "中秋節 · 月色": [
    "Mid-Autumn Moon",
    "中秋節・月",
    "मध्य-शरद चाँद"
  ],
  "元旦跨年 · 煙火": [
    "New Year fireworks",
    "新年・花火",
    "नववर्ष आतिशबाज़ी"
  ],
  "聖誕節 · 星光飛雪": [
    "Christmas snow",
    "クリスマス・雪",
    "क्रिसमस बर्फ़"
  ],
  "萬聖節 · 南瓜夜": [
    "Halloween pumpkins",
    "ハロウィン・カボチャ",
    "हैलोवीन कद्दू"
  ],
  "演算法資料分布比較矩陣": [
    "Sorting distribution matrix",
    "ソート分布比較",
    "सॉर्ट वितरण मैट्रिक्स"
  ],
  "演算法 × 資料分布": [
    "Algorithm × distribution",
    "アルゴリズム × データ分布",
    "एल्गोरिदम × वितरण"
  ],
  "矩陣設定": [
    "Matrix settings",
    "マトリクス設定",
    "मैट्रिक्स सेटिंग"
  ],
  "熱力圖指標": [
    "Heatmap metric",
    "ヒートマップ指標",
    "हीटमैप माप"
  ],
  "總操作步數": [
    "Total steps",
    "総操作数",
    "कुल चरण"
  ],
  "比較次數": [
    "Comparisons",
    "比較回数",
    "तुलनाएँ"
  ],
  "元素數量": [
    "Items",
    "要素数",
    "तत्व"
  ],
  "矩陣元素數量": [
    "Matrix items",
    "マトリクスの要素数",
    "मैट्रिक्स तत्व"
  ],
  "換一組 Seed": [
    "Reshuffle seed",
    "シードを変更",
    "सीड बदलें"
  ],
  "排序演算法": [
    "Algorithm",
    "アルゴリズム",
    "एल्गोरिदम"
  ],
  "隨機": [
    "Random",
    "ランダム",
    "यादृच्छिक"
  ],
  "隨機分布": [
    "Random",
    "ランダム",
    "यादृच्छिक"
  ],
  "接近排序": [
    "Nearly sorted",
    "ほぼ整列済み",
    "लगभग क्रमबद्ध"
  ],
  "完全反向": [
    "Reversed",
    "逆順",
    "उलटा"
  ],
  "大量重複": [
    "Duplicates",
    "重複あり",
    "दोहराव"
  ],
  "大量重複值": [
    "Duplicates",
    "重複あり",
    "दोहराव"
  ],
  "評價圖例": [
    "Rating legend",
    "評価の凡例",
    "रेटिंग कुंजी"
  ],
  "同欄操作量由少到多": [
    "Fewer → more operations per column",
    "列内の操作数が少ない順",
    "हर स्तंभ में कम से अधिक"
  ],
  "佳": [
    "A",
    "秀",
    "A"
  ],
  "優": [
    "B",
    "優",
    "B"
  ],
  "差": [
    "D",
    "劣",
    "D"
  ],
  "弱": [
    "E",
    "弱",
    "E"
  ],
  "最佳": [
    "Best",
    "最良",
    "सर्वश्रेष्ठ"
  ],
  "並列最佳": [
    "Tied best",
    "同率最良",
    "संयुक्त सर्वश्रेष्ठ"
  ],
  "比較": [
    "Compare",
    "比較",
    "तुलना"
  ],
  "開始比較": [
    "Start comparison",
    "比較開始",
    "तुलना शुरू"
  ],
  "暫停比較": [
    "Pause comparison",
    "比較を一時停止",
    "तुलना रोकें"
  ],
  "繼續比較": [
    "Resume comparison",
    "比較を再開",
    "तुलना जारी रखें"
  ],
  "重新比較": [
    "Compare again",
    "再比較",
    "फिर तुलना करें"
  ],
  "比較設定": [
    "Comparison settings",
    "比較設定",
    "तुलना सेटिंग"
  ],
  "圖表": [
    "Chart",
    "グラフ",
    "चार्ट"
  ],
  "資料分布": [
    "Data distribution",
    "データ分布",
    "डेटा वितरण"
  ],
  "全選四組資料": [
    "Select all four datasets",
    "4種類を全選択",
    "चारों डेटा चुनें"
  ],
  "視覺工作室": [
    "Visual studio",
    "ビジュアル設定",
    "दृश्य स्टूडियो"
  ],
  "圖表配色": [
    "Chart colors",
    "グラフの配色",
    "चार्ट रंग"
  ],
  "長條": [
    "Bars",
    "棒グラフ",
    "बार"
  ],
  "圓形": [
    "Wheel",
    "円形",
    "वृत्त"
  ],
  "螺旋": [
    "Spiral",
    "らせん",
    "सर्पिल"
  ],
  "散點": [
    "Scatter",
    "散布図",
    "बिखराव"
  ],
  "圖片排序": [
    "Photo sort",
    "画像ソート",
    "फ़ोटो सॉर्ट"
  ],
  "跟隨主題": [
    "Use theme",
    "テーマに従う",
    "थीम के रंग"
  ],
  "影片工作室": [
    "Video studio",
    "動画スタジオ",
    "वीडियो स्टूडियो"
  ],
  "影片版型": [
    "Orientation",
    "画面の向き",
    "अभिविन्यास"
  ],
  "影片長度": [
    "Duration",
    "動画の長さ",
    "अवधि"
  ],
  "直式 9:16": [
    "Portrait 9:16",
    "縦 9:16",
    "लंबवत 9:16"
  ],
  "橫式 16:9": [
    "Landscape 16:9",
    "横 16:9",
    "क्षैतिज 16:9"
  ],
  "自訂秒數": [
    "Custom duration",
    "秒数を指定",
    "कस्टम अवधि"
  ],
  "自訂影片秒數": [
    "Custom seconds",
    "動画の秒数",
    "कस्टम सेकंड"
  ],
  "影片格式": [
    "Format",
    "動画形式",
    "वीडियो प्रारूप"
  ],
  "自動選擇": [
    "Auto",
    "自動",
    "स्वतः"
  ],
  "畫素": [
    "Resolution",
    "解像度",
    "रिज़ॉल्यूशन"
  ],
  "加入排序音效": [
    "Include sorting sounds",
    "ソート音を含める",
    "सॉर्ट ध्वनि जोड़ें"
  ],
  "影片音效風格": [
    "Video sound",
    "動画の音色",
    "वीडियो ध्वनि"
  ],
  "影片音量": [
    "Video volume",
    "動画の音量",
    "वीडियो वॉल्यूम"
  ],
  "試聽": [
    "Preview sound",
    "試聴",
    "सुनें"
  ],
  "生成影片": [
    "Generate video",
    "動画を書き出す",
    "वीडियो तैयार करें"
  ],
  "重新生成": [
    "Generate again",
    "再生成",
    "फिर बनाएँ"
  ],
  "下載影片": [
    "Download video",
    "動画をダウンロード",
    "वीडियो डाउनलोड"
  ],
  "取消錄影": [
    "Cancel recording",
    "録画をキャンセル",
    "रिकॉर्डिंग रद्द करें"
  ],
  "排序 Playground": [
    "Sorting Playground",
    "ソート Playground",
    "सॉर्ट Playground"
  ],
  "演算法名稱": [
    "Algorithm name",
    "アルゴリズム名",
    "एल्गोरिदम का नाम"
  ],
  "載入範例": [
    "Load example",
    "例を読み込む",
    "उदाहरण लोड करें"
  ],
  "演算法程式碼": [
    "Algorithm code",
    "アルゴリズムのコード",
    "एल्गोरिदम कोड"
  ],
  "試跑資料": [
    "Test input",
    "テスト入力",
    "परीक्षण इनपुट"
  ],
  "試跑程式": [
    "Test run",
    "試しに実行",
    "परीक्षण चलाएँ"
  ],
  "加入競賽": [
    "Add to races",
    "対戦に追加",
    "दौड़ में जोड़ें"
  ],
  "前往競賽": [
    "Go to arena",
    "対戦へ",
    "अखाड़े पर जाएँ"
  ],
  "試跑預覽": [
    "Run preview",
    "実行プレビュー",
    "परीक्षण पूर्वावलोकन"
  ],
  "排序音效": [
    "Sorting sound",
    "ソート音",
    "सॉर्ट ध्वनि"
  ],
  "音效風格": [
    "Sound style",
    "音色",
    "ध्वनि शैली"
  ],
  "音量": [
    "Volume",
    "音量",
    "वॉल्यूम"
  ],
  "播放速度": [
    "Speed",
    "再生速度",
    "गति"
  ],
  "資料設定": [
    "Data settings",
    "データ設定",
    "डेटा सेटिंग"
  ],
  "自訂陣列": [
    "Custom array",
    "カスタム配列",
    "कस्टम ऐरे"
  ],
  "套用資料": [
    "Apply data",
    "データを適用",
    "डेटा लागू करें"
  ],
  "展開": [
    "Show",
    "展開",
    "दिखाएँ"
  ],
  "收起": [
    "Hide",
    "閉じる",
    "छिपाएँ"
  ],
  "虛擬碼": [
    " pseudocode",
    "疑似コード",
    " स्यूडोकोड"
  ],
  "程式碼": [
    " code",
    "コード",
    " कोड"
  ],
  "準備就緒": [
    "Ready",
    "準備完了",
    "तैयार"
  ],
  "競賽進行中": [
    "Racing",
    "対戦中",
    "दौड़ जारी"
  ],
  "已暫停": [
    "Paused",
    "一時停止",
    "रुका है"
  ],
  "競賽完成": [
    "Finished",
    "対戦終了",
    "पूरा"
  ],
  "已完成": [
    "Done",
    "完了",
    "पूरा"
  ],
  "操作步數": [
    "Steps",
    "操作数",
    "चरण"
  ],
  "播放時間": [
    "Time",
    "再生時間",
    "समय"
  ],
  "交換次數": [
    "Swaps",
    "交換回数",
    "अदला-बदली"
  ],
  "寫入次數": [
    "Writes",
    "書き込み回数",
    "लेखन"
  ]
};
type Translate = (source: string, values?: Readonly<Record<string, string | number>>) => string;
const columns = { en: 0, ja: 1, hi: 2 } as const;
const LanguageContext = createContext<{language: Language; setLanguage: (language: Language) => void; t: Translate}>({
  language: "zh-TW", setLanguage: () => {}, t: source => source,
});

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() => {
    try {
      const saved = localStorage.getItem("sort-arena-language");
      return LANGUAGES.find(item => item.id === saved)?.id ?? "zh-TW";
    } catch { return "zh-TW"; }
  });

  useEffect(() => {
    document.documentElement.lang = language;
    const title = "排序演算法實驗場";
    document.title = `Sort Arena — ${language === "zh-TW" ? title : additionalTranslations[title][columns[language]]}`;
    try { localStorage.setItem("sort-arena-language", language); } catch { /* Storage is optional. */ }
  }, [language]);

  const t: Translate = (source, values) => {
    const copy = language === "zh-TW" ? source :
      (translations[source] ?? additionalTranslations[source])?.[columns[language]] ?? source;
    return values ? copy.replace(/\{(\w+)\}/g, (token, key) => String(values[key] ?? token)) : copy;
  };
  return <LanguageContext.Provider value={{ language, setLanguage, t }}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);

export function translateSortError(message: string, t: Translate) {
  const indexError = /^索引 (.+) 超出 0～(\d+)。$/.exec(message);
  return indexError
    ? t("索引 {index} 超出 0～{max}。", { index: indexError[1], max: indexError[2] })
    : t(message);
}

export function describeLaneOperation(lane: Lane, t: Translate) {
  if (lane.done) return t("所有元素已就位");
  const [first, second] = lane.active;
  switch (lane.lastOperation) {
    case "compare":
      return first === second || second === undefined
        ? t("比較索引 {index} 的數值。", { index: first })
        : t("比較索引 {first} 與 {second}。", { first, second });
    case "swap":
      return t("交換索引 {first} 與 {second}。", { first, second });
    case "write":
      return t("將 {value} 寫入索引 {index}。", { value: lane.values[first], index: first });
    default:
      return t("準備就緒");
  }
}
