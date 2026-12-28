## 状态

完成只读评审。检查了 `src/pages/`、`src/components/`、`src/lib/` 和相关样式，未修改任何文件。

## 发现的问题（按严重程度排序）

1. **中｜外链缺少协议限制。** 资讯原文、其他报道和活动链接直接写入 `href`，数据校验只要求链接能被解析为 URI。触发条件是 RSS 或社区汇总等上游来源提供可解析、但不适合作为网页导航的链接。当前快照中的外链均为 HTTPS。 [NewsCard.astro:31](<D:/一切/AI jihe/src/components/NewsCard.astro:31>) · [NewsCard.astro:46](<D:/一切/AI jihe/src/components/NewsCard.astro:46>) · [PromoCard.astro:45](<D:/一切/AI jihe/src/components/PromoCard.astro:45>)

2. **中｜零资讯期从归档列表消失。** 归档列表只保留资讯数大于零的期刊，详情页却会生成该期路由。触发条件是当天没有抓到符合条件的资讯。采集器仍会保存当期活动和采集统计，读者却无法从归档列表进入这一期，归档总数也会少算。 [archive/index.astro:7](<D:/一切/AI jihe/src/pages/archive/index.astro:7>) · [archive/[date].astro:8](<D:/一切/AI jihe/src/pages/archive/[date].astro:8>) · [collect.ts:113](<D:/一切/AI jihe/scripts/collect.ts:113>)

3. **中｜社区卡片把来源抓取显示成活动验证。** 现有静态产物中，8 张社区卡片全部同时显示「可领」和「上次验证」，而页面本身说明社区条目未经逐条核实。触发条件是社区条目的 `status` 为 `active` 且 `lastChecked` 有值。按契约，该时间表示成功抓取来源的时间。 [PromoCard.astro:10](<D:/一切/AI jihe/src/components/PromoCard.astro:10>) · [PromoCard.astro:44](<D:/一切/AI jihe/src/components/PromoCard.astro:44>) · [promos.astro:20](<D:/一切/AI jihe/src/pages/promos.astro:20>)

4. **中｜索引引用缺失期刊时，首页可能显示无数据，归档分页可能指向 404。** 首页只尝试读取索引第一期。详情页先按原始索引计算相邻期号，再跳过读不到的期刊。触发条件是索引仍引用已缺失或无法解析的日报文件。内存模拟已确认最新文件缺失时，即使上一期可读，首页的数据读取仍返回 `null`。 [data.ts:7](<D:/一切/AI jihe/src/lib/data.ts:7>) · [data.ts:24](<D:/一切/AI jihe/src/lib/data.ts:24>) · [archive/[date].astro:8](<D:/一切/AI jihe/src/pages/archive/[date].astro:8>)

5. **中｜小字号文字对比度不足。** 浅色模式下，卡片中来源、时间等次要文字在白底上的对比度为 **3.13:1**。深色模式下，选中的分类按钮白字与底色的对比度为 **2.58:1**。两者均低于普通文字的 WCAG AA **4.5:1** 要求。触发条件是使用对应配色浏览资讯列表。 [global.css:7](<D:/一切/AI jihe/src/styles/global.css:7>) · [global.css:31](<D:/一切/AI jihe/src/styles/global.css:31>) · [global.css:161](<D:/一切/AI jihe/src/styles/global.css:161>) · [global.css:195](<D:/一切/AI jihe/src/styles/global.css:195>)

6. **低｜筛选状态和结果数缺少辅助技术语义。** 分类切换只更新 CSS 类，结果数只更新文本。触发条件是使用屏幕阅读器切换分类、来源或搜索词。按钮没有暴露选中状态，结果数更新也没有实时播报机制。 [FilterBar.astro:11](<D:/一切/AI jihe/src/components/FilterBar.astro:11>) · [FilterBar.astro:28](<D:/一切/AI jihe/src/components/FilterBar.astro:28>) · [FilterBar.astro:52](<D:/一切/AI jihe/src/components/FilterBar.astro:52>)

7. **低｜活动卡片在窄屏上超出内容区。** 320 CSS 像素宽的视口扣除两侧内边距后只剩 280 像素，活动网格仍要求每列至少 300 像素。触发条件是在该宽度打开有活动卡片的页面，卡片会挤掉右侧留白。 [global.css:60](<D:/一切/AI jihe/src/styles/global.css:60>) · [global.css:251](<D:/一切/AI jihe/src/styles/global.css:251>)

**未发现问题** · `DailyBrief.astro` 的空速览处理、`format.ts` 的北京时间跨日格式化、现有静态产物中的 `withBase()` 站内路径，以及分类、来源、关键词组合筛选的匹配逻辑。

## 风险

检查使用源码、现有 `dist/` 产物和内存模拟。`node --test tests/*.test.ts` 实际输出 **24 通过、0 失败**，`node scripts/validate-data.ts` 校验了当前三份数据文件。未重新构建，也未在浏览器或屏幕阅读器中实测。

## 建议

优先限制外链协议、纠正社区卡片文案，并让首页、归档列表和分页使用同一份可读取的期刊列表，保留零资讯期。随后补齐筛选状态语义，修正文字配色和活动网格的窄屏列宽。