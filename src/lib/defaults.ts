/**
 * Default document and sample content.
 *
 * The sample body is real Urdu prose so the preview shows meaningful
 * RTL-justified columns on first load, and so the tests have representative
 * text to break.
 */
import { DEFAULT_FONT_ID, getFont } from '../config/fonts'
import type { BrandingSettings, FlowConfig, FrontPageDoc, IssueContent } from './types'

export const DEFAULT_BRANDING: BrandingSettings = {
  registrationNumber: 'RNP-LHR-2024-096',
  whatsappNumber: '0300 9600096',
  mastheadEnglish: 'DAILY 96 NEWS LAHORE',
  mastheadUrdu: 'روزنامہ',
  editorName: 'مدیر: رانا محمد یاسین',
  legalAdvisor: 'قانونی مشیر: چوہدری عرفان احمد ایڈووکیٹ',
  footerContact: 'رابطہ: 042-96000096  •  دفتر: مال روڈ، لاہور  •  info@96news.pk',
  // The paper's real masthead scan, bundled with the app. Clear it in the form
  // to fall back to the built-in SVG recreation.
  mastheadImage: { dataUrl: '/masthead-default.jpg', name: 'masthead-default.jpg' },
}

const SAMPLE_BODY = [
  'لاہور (نمائندہ خصوصی) وزیراعلیٰ پنجاب نے صوبے بھر میں صحت کے شعبے میں جاری اصلاحات کا جائزہ لیتے ہوئے کہا ہے کہ عوام کو معیاری اور مفت طبی سہولیات کی فراہمی حکومت کی اولین ترجیح ہے۔ اجلاس میں بتایا گیا کہ نئے اسپتالوں کی تعمیر اور موجودہ مراکز صحت کی اپ گریڈیشن کا کام تیزی سے جاری ہے۔',
  'اجلاس کے دوران متعلقہ حکام نے صوبے میں ادویات کی مسلسل دستیابی، ڈاکٹروں اور عملے کی حاضری کو یقینی بنانے اور ایمرجنسی سروسز کی بہتری سے متعلق تفصیلی بریفنگ دی۔ وزیراعلیٰ نے ہدایت کی کہ کسی بھی مریض کو ادویات کی عدم دستیابی کی شکایت نہیں ہونی چاہیے اور نگرانی کا نظام مزید مضبوط بنایا جائے۔',
  'انہوں نے کہا کہ دیہی علاقوں میں بنیادی مراکز صحت کو فعال بنانے کے لیے خصوصی فنڈز مختص کیے گئے ہیں تاکہ دور دراز کی آبادی کو بھی شہر کے برابر سہولیات میسر آ سکیں۔ اس موقع پر صوبائی وزیر صحت اور دیگر اعلیٰ حکام بھی موجود تھے۔',
].join('\n')

export const DEFAULT_ISSUE: IssueContent = {
  pageNumber: '01',
  issueNumber: '287',
  price: '20',
  isoDate: '2026-07-14',
  photo: null,
  headlineLine1: 'صوبے بھر میں صحت کے شعبے کی اصلاحات کا جائزہ',
  headlineLine2: 'معیاری اور مفت طبی سہولیات حکومت کی اولین ترجیح ہے، وزیراعلیٰ',
  byline: 'رپورٹ: نمائندہ خصوصی ۹۶ نیوز لاہور',
  body: SAMPLE_BODY,
  columnImages: [],
}

export const DEFAULT_FLOW: FlowConfig = {
  overflowMode: 'continue',
  baseFontSize: 16,
  minFontSize: 12,
  maxFontSize: 18,
  lineHeightRatio: getFont(DEFAULT_FONT_ID).suggestedLineHeightRatio,
  columnCount: 2,
  columnGap: 24,
}

export function createDefaultDoc(): FrontPageDoc {
  return {
    branding: { ...DEFAULT_BRANDING },
    issue: { ...DEFAULT_ISSUE },
    flow: { ...DEFAULT_FLOW },
    fontId: DEFAULT_FONT_ID,
  }
}
