/**
 * 邀请码配置（后端验证）
 * 格式：年份(4位) + 随机数字(4位) = 8位
 * 规则：邀请码只能在对应年份内使用
 */

// 2025年邀请码 (25个)
export const INVITATION_CODES_2025 = [
  "20251001",
  "20252847",
  "20253692",
  "20254138",
  "20255726",
  "20256394",
  "20257052",
  "20258461",
  "20259283",
  "20250174",
  "20251539",
  "20252680",
  "20253917",
  "20254265",
  "20255803",
  "20256471",
  "20257329",
  "20258056",
  "20259642",
  "20250718",
  "20251894",
  "20252306",
  "20253475",
  "20254921",
  "20255687",
  "20256767",
];

// 2026年邀请码 (25个)
export const INVITATION_CODES_2026 = [
  "20261023",
  "20262859",
  "20263471",
  "20264106",
  "20265738",
  "20266392",
  "20267084",
  "20268527",
  "20269150",
  "20260246",
  "20261683",
  "20262917",
  "20263504",
  "20264872",
  "20265319",
  "20266045",
  "20267761",
  "20268293",
  "20269608",
  "20260534",
  "20261976",
  "20262418",
  "20263862",
  "20264597",
  "20265103",
  "20266767",
];

// 所有有效邀请码
export const ALL_INVITATION_CODES = [
  ...INVITATION_CODES_2025,
  ...INVITATION_CODES_2026,
];

/**
 * 验证邀请码是否有效
 */
export const validateInvitationCode = (
  code: string,
): {
  valid: boolean;
  year: number | null;
  message: string;
} => {
  // 检查格式：必须是8位数字
  if (!/^\d{8}$/.test(code)) {
    return {
      valid: false,
      year: null,
      message: "邀请码格式不正确，必须是8位数字",
    };
  }

  // 检查是否在有效邀请码列表中
  if (!ALL_INVITATION_CODES.includes(code)) {
    return {
      valid: false,
      year: null,
      message: "邀请码无效",
    };
  }

  // 提取年份
  const year = parseInt(code.substring(0, 4), 10);

  return {
    valid: true,
    year,
    message: `邀请码有效，可在 ${year} 年内使用`,
  };
};

/**
 * 检查邀请码是否在有效期内
 */
export const isInvitationCodeActive = (
  code: string,
): {
  active: boolean;
  message: string;
  expiredYear?: number;
} => {
  const validation = validateInvitationCode(code);

  if (!validation.valid) {
    return {
      active: false,
      message: validation.message,
    };
  }

  const currentYear = new Date().getFullYear();
  const codeYear = validation.year!;

  if (currentYear > codeYear) {
    return {
      active: false,
      message: `您的邀请码已过期，该邀请码仅在 ${codeYear} 年有效`,
      expiredYear: codeYear,
    };
  }

  return {
    active: true,
    message: `邀请码有效，可使用至 ${codeYear} 年底`,
  };
};
