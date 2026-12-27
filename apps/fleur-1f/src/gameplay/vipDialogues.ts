// apps/fleur-1f/src/gameplay/vipDialogues.ts
// 8 MIT avatar-studio named VIP regulars (zero AVG walls; <= 28 chars/line, <= 90 chars postcard).
import type { DaySummaryReceipt, DomainErrorCode, FloorNumber, StyleTag } from '@fleur/shared-core';

export interface VipMicroDialogue {
  readonly vipId: string;
  readonly name: string;
  readonly lines: readonly string[];
  readonly postcardBody: string;
  readonly requiredTags: readonly StyleTag[];
  readonly preferredSkuId: string;
}

export interface FloorMilestoneProgress {
  readonly floor: FloorNumber;
  readonly label: string;
  readonly unlocked: boolean;
  readonly reqCash: number;
  readonly reqFame: number;
  readonly fameRatio01: number;
}

export interface GameplaySnapshot {
  readonly version: number;
  readonly day: number;
  readonly cash: number;
  readonly fame: number;
  readonly simTimeSec: number;
  readonly isOpen: boolean;
  readonly breathingScore: number;
  readonly breathingMultiplier: number;
  readonly vipWeight: number;
  readonly staffCount: number;
  readonly hasClaire: boolean;
  readonly freeBlankCanvases: number;
  readonly inTransitCount: number;
  readonly signatureCount: number;
  readonly lastReceipt: DaySummaryReceipt | null;
  readonly pendingCommissions: number;
  readonly currentMilestone: string;
  readonly floorProgress: readonly FloorMilestoneProgress[];
  readonly lastDialogue: VipMicroDialogue | null;
  readonly storageMode: 'indexeddb' | 'memory';
  readonly inventoryHealthy: boolean;
}

export interface AdSlotOutcome {
  readonly rewarded: boolean;
  readonly cashDelta: number;
  readonly note: string;
}

export interface ActionResult<T = unknown> {
  readonly ok: boolean;
  readonly code?: DomainErrorCode;
  readonly message: string;
  readonly data?: T;
}

export const FLOOR_LABELS: Readonly<Record<1 | 2 | 3 | 4 | 5, string>> = {
  1: '1F 左岸买手首店',
  2: '2F 高定丝绸礼服',
  3: '3F 香氛珠宝沙龙',
  4: '4F 私人订制工坊',
  5: '5F 巴黎大秀席位',
};

export const AD_SLOT_TO_PLACEMENT = {
  AD_RESTOCK_EXPRESS: 'rush_paris_restock',
  AD_DAILY_GRANT: 'double_day_settlement',
  AD_VIP_INVITE: 'invite_vip_guest',
  AD_PRINT_YARN: 'unlock_atelier_print',
} as const;

export const VIP_MICRO_DIALOGUES: Readonly<Record<string, VipMicroDialogue>> = {
  vip_sophia: {
    vipId: 'vip_sophia',
    name: 'Sophia Laurent',
    lines: ['晨光落在米白衬衣上，留白我很喜欢。', '今晚雕塑预览，想找件安静的。', '就它吧，不用繁复配饰。'],
    postcardBody: '雕塑展十周年快开了，替我留一件利落的象牙真丝衬衫，配简单珍珠链就好。—— Sophia',
    requiredTags: ['quiet_lux'],
    preferredSkuId: 'sku_shirt_ivory',
  },
  vip_mei: {
    vipId: 'vip_mei',
    name: 'Mei Lin',
    lines: ['木香配亚麻，像刚翻开的旧样册。', '给新香找块丝巾印花，留三分呼吸。', '落几笔细线就行，别填满。'],
    postcardBody: '下周调香沙龙想带走你的手绘印花，笔触越克制越好，让纱线自己说话。—— Mei',
    requiredTags: ['quiet_lux', 'accent'],
    preferredSkuId: 'sku_acc_scarf',
  },
  vip_kenji: {
    vipId: 'vip_kenji',
    name: 'Kenji Sato',
    lines: ['挂杆间距很宽，衣服终于能呼吸了。', '这件大衣比例准，领口无多余弧度。', '先替我留着，下周定稿来取。'],
    postcardBody: '下午风凉了，替我留着那件炭灰大衣，肩线很干净，周二傍晚画廊散场我来取。—— Kenji',
    requiredTags: ['quiet_lux', 'commute'],
    preferredSkuId: 'sku_coat_charcoal',
  },
  vip_olivia: {
    vipId: 'vip_olivia',
    name: 'Olivia Bennett',
    lines: ['街角的光比我想象中更柔和。', '秋季号第三页，正缺一个安静角落。', '这件百褶裙的垂感正好入镜。'],
    postcardBody: '季刊要拍左岸晨光专题，麻烦留一套百褶中裙和浅色衬衫，拍摄日我亲来。—— Olivia',
    requiredTags: ['commute', 'quiet_lux'],
    preferredSkuId: 'sku_skirt_cream',
  },
  vip_daniel: {
    vipId: 'vip_daniel',
    name: 'Daniel Moreau',
    lines: ['抬手拉弓，袖口分寸最关键。', '深色布料低光不反光才够安静。', '这件暗纹衬衣正合室内乐夜场。'],
    postcardBody: '香榭丽舍室内乐排练在即，请替我留意哑光深色袖口利落的衬衫。—— Daniel',
    requiredTags: ['evening', 'commute'],
    preferredSkuId: 'sku_shirt_emerald',
  },
  vip_aisha: {
    vipId: 'vip_aisha',
    name: 'Aisha Haddad',
    lines: ['十年后再打开衣柜，它依然成立。', '香槟缎面配淡珍珠，分寸刚刚好。', '把这条礼裙先为晚宴留出来。'],
    postcardBody: '基金会晚宴将至，期待看到你搭配的礼裙与珍珠饰品，无需喧哗。—— Aisha',
    requiredTags: ['evening', 'vintage'],
    preferredSkuId: 'sku_dress_champagne',
  },
  vip_emma: {
    vipId: 'vip_emma',
    name: 'Emma Lefèvre',
    lines: ['早起取花，鞋跟和裙摆都要体面。', '我顺手放了束尤加利在收银台边。', '焦糖配奶白，像旧书的扉页纸。'],
    postcardBody: '花市转凉了，留一双米白乐福鞋给修复工坊穿，顺便看看你新搭的橱窗。—— Emma',
    requiredTags: ['vintage', 'quiet_lux'],
    preferredSkuId: 'sku_shoe_ivory',
  },
  vip_ryan: {
    vipId: 'vip_ryan',
    name: 'Ryan Mercer',
    lines: ['下午四点的窗光很有胶片质感。', '外景勘景需要一件扛风的风衣。', '玳瑁墨镜和驼色层次挺耐看。'],
    postcardBody: '这周拍文艺片外景，需要双排扣风衣配宽檐墨镜，黄金五分钟见。—— Ryan',
    requiredTags: ['commute', 'accent'],
    preferredSkuId: 'sku_acc_sunglasses',
  },
};
