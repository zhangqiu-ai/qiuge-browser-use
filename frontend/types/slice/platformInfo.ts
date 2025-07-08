// 平台类型
export type PlatformKey = "xhs" | "wechat" | "douyin" | "kuaishou" | "bilibili";

// 平台代码映射
export const PLATFORM_CODES = {
  xhs: 0,
  wechat: 1,
  douyin: 2,
  kuaishou: 3,
  bilibili: 4,
} as const;

// 从常量映射中推导平台代码类型
export type PlatformCode = (typeof PLATFORM_CODES)[PlatformKey];

// 平台信息接口
interface PlatformInfoType {
  platformCode: PlatformCode;
  platformName: string;
  platformUrl: string;
}

// 平台详细信息
const platformDetails: Record<PlatformKey, PlatformInfoType> = {
  xhs: {
    platformCode: PLATFORM_CODES.xhs,
    platformName: "小红书",
    platformUrl: "https://www.xiaohongshu.com",
  },
  wechat: {
    platformCode: PLATFORM_CODES.wechat,
    platformName: "微信",
    platformUrl: "https://channels.weixin.qq.com",
  },
  douyin: {
    platformCode: PLATFORM_CODES.douyin,
    platformName: "抖音",
    platformUrl: "https://creator.douyin.com/",
  },
  kuaishou: {
    platformCode: PLATFORM_CODES.kuaishou,
    platformName: "快手",
    platformUrl: "https://cp.kuaishou.com/profile",
  },
  bilibili: {
    platformCode: PLATFORM_CODES.bilibili,
    platformName: "哔哩哔哩",
    platformUrl: "https://www.bilibili.com",
  },
};

export const PlatformInfo = platformDetails;
