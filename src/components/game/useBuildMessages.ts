'use client';

import { useCallback } from 'react';
import { decodeMsg, useLocale, useMessages } from 'gt-next/client';

/** 旧建筑沿用英文词条，新素材已有中文原文。中文界面搜索时无需逐条请求同语翻译。 */
export function useBuildMessages() {
  const locale = useLocale();
  const translate = useMessages();
  return useCallback((message: string) => {
    const source = decodeMsg(message);
    if (locale === 'zh' && /[\u3400-\u9fff]/.test(source)) return source;
    return String(translate(message));
  }, [locale, translate]);
}
