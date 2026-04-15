/**
 * Taskdun Pitch Deck Generator
 * ----------------------------------------
 * Usage:
 * 1) Put assets in: ./pitch_assets (or set TASKDUN_ASSETS_DIR)
 * 2) npm i pptxgenjs
 * 3) node create_taskdun_pitch_deck.js
 *
 * Optional env:
 * - TASKDUN_ASSETS_DIR=/absolute/or/relative/path
 * - TASKDUN_OUTPUT=./Taskdun_Pitch_Deck_SIAH.pptx
 */

const fs = require('node:fs');
const path = require('node:path');
const pptxgen = require('pptxgenjs');

const ASSETS_DIR = process.env.TASKDUN_ASSETS_DIR
  ? path.resolve(process.env.TASKDUN_ASSETS_DIR)
  : path.resolve(process.cwd(), 'pitch_assets');
const OUTPUT_FILE = process.env.TASKDUN_OUTPUT
  ? path.resolve(process.env.TASKDUN_OUTPUT)
  : path.resolve(process.cwd(), 'Taskdun_Pitch_Deck_SIAH.pptx');

// Original paths from the generated draft (OpenAI assistant)
const RAW_ASSETS = {
  cover: '/mnt/data/SIMBIOSE 169.png',
  bgPattern:
    '/mnt/data/gpt-image-1.5_An_technologic_pattern_image_to_serve_as_a_background_for_a_blog_that_discusses_-0.jpg',
  bgHumanAi:
    '/mnt/data/gpt-image-1.5_An_image_to_serve_as_a_background_for_a_blog_that_discusses_the_revolution_cause-0.jpg',
  cardProblem: '/mnt/data/card-1-1770080450983.png',
  cardFear: '/mnt/data/card-1-1770762805695.png',
  cardAmplify: '/mnt/data/card-3-1770768093419.png',
  cardMovement: '/mnt/data/card-4-1770080451001.png',
  uiDashboard: '/mnt/data/Captura de tela 2025-12-04 181851.png',
  uiPense: '/mnt/data/Captura de tela 2026-01-08 231624.png',
  uiVisualId: '/mnt/data/Captura de tela 2026-01-08 231830.png',
  uiChatbot: '/mnt/data/Captura de tela 2026-01-15 105553.png',
  uiLogin: '/mnt/data/login.png',
  diagram: '/mnt/data/Captura de tela 2025-12-28 161422.png',
};

function resolveAssetPath(raw) {
  if (!raw) return null;
  if (fs.existsSync(raw)) return raw;
  const byName = path.join(ASSETS_DIR, path.basename(raw));
  if (fs.existsSync(byName)) return byName;
  return null;
}

const IMG = Object.fromEntries(Object.entries(RAW_ASSETS).map(([k, v]) => [k, resolveAssetPath(v)]));

const pptx = new pptxgen();
pptx.layout = 'LAYOUT_WIDE'; // 13.333 x 7.5
pptx.author = 'Taskdun';
pptx.company = 'Taskdun';
pptx.subject = 'Pitch Deck';
pptx.title = 'Taskdun Pitch Deck SIA&H';

const W = 13.333;
const H = 7.5;

const C = {
  bg: '0A0E1A',
  panel: '0E1626',
  panel2: '0B1323',
  line: '21324D',
  text: 'E6EAF2',
  muted: '9AA6BA',
  cyan: '43D9C9',
  blue: '0AA0E1',
  amber: 'FFA800',
  green: '2BB673',
};

function imageSizing(x, y, w, h) {
  return { x, y, w, h };
}

function addImageOrFallback(slide, imgPath, x, y, w, h, label) {
  if (imgPath && fs.existsSync(imgPath)) {
    slide.addImage({ path: imgPath, ...imageSizing(x, y, w, h) });
    return;
  }
  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    radius: 0.12,
    fill: { color: '141C2C' },
    line: { color: C.line, transparency: 20 },
  });
  slide.addText(`Imagem ausente:\n${label}`, {
    x: x + 0.2,
    y: y + h / 2 - 0.25,
    w: w - 0.4,
    h: 0.5,
    fontFace: 'Aptos',
    fontSize: 10,
    color: C.muted,
    align: 'center',
    valign: 'mid',
  });
}

function addTopBar(slide, title, rightTag) {
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: W,
    h: 0.62,
    fill: { color: '07101E' },
    line: { color: '07101E' },
  });
  slide.addText(title, {
    x: 0.6,
    y: 0.16,
    w: W - 1.2,
    h: 0.4,
    fontFace: 'Aptos Display',
    fontSize: 16,
    color: C.text,
    bold: true,
    characterSpace: 1,
  });
  if (rightTag) {
    slide.addShape(pptx.ShapeType.roundRect, {
      x: W - 3.2,
      y: 0.15,
      w: 2.6,
      h: 0.36,
      radius: 0.08,
      fill: { color: '0B162A', transparency: 10 },
      line: { color: C.line, transparency: 30 },
    });
    slide.addText(rightTag, {
      x: W - 3.2,
      y: 0.19,
      w: 2.6,
      h: 0.3,
      fontFace: 'Aptos',
      fontSize: 11,
      color: C.cyan,
      align: 'center',
      bold: true,
    });
  }
}

function addFooter(slide, left, right) {
  slide.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: H - 0.42,
    w: W,
    h: 0.42,
    fill: { color: '07101E', transparency: 5 },
    line: { color: '07101E' },
  });
  slide.addText(left || 'TASKDUN — SIA&H', {
    x: 0.6,
    y: H - 0.33,
    w: 6,
    h: 0.25,
    fontFace: 'Aptos',
    fontSize: 10,
    color: C.muted,
  });
  slide.addText(right || '', {
    x: W - 4.2,
    y: H - 0.33,
    w: 3.6,
    h: 0.25,
    fontFace: 'Aptos',
    fontSize: 10,
    color: C.muted,
    align: 'right',
  });
}

function addGlassPanel(slide, x, y, w, h) {
  slide.addShape(pptx.ShapeType.roundRect, {
    x,
    y,
    w,
    h,
    radius: 0.12,
    fill: { color: C.panel, transparency: 10 },
    line: { color: C.line, transparency: 25 },
  });
}

function addSectionTitle(slide, title, subtitle) {
  slide.addText(title, {
    x: 0.8,
    y: 0.95,
    w: W - 1.6,
    h: 0.6,
    fontFace: 'Aptos Display',
    fontSize: 34,
    color: C.text,
    bold: true,
  });
  if (subtitle) {
    slide.addText(subtitle, {
      x: 0.82,
      y: 1.55,
      w: W - 1.64,
      h: 0.5,
      fontFace: 'Aptos',
      fontSize: 14,
      color: C.muted,
    });
  }
}

// Slide 1 - Cover
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addImageOrFallback(s, IMG.cover, 0, 0, W, H, 'cover');
  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: W * 0.54,
    h: H,
    fill: { color: '050B14', transparency: 28 },
    line: { color: '050B14', transparency: 100 },
  });
  s.addText('TASKDUN', {
    x: 0.85,
    y: 1.55,
    w: W * 0.5,
    h: 0.8,
    fontFace: 'Aptos Display',
    fontSize: 54,
    color: C.text,
    bold: true,
    characterSpace: 1,
  });
  s.addText('SIA&H', {
    x: 0.88,
    y: 2.25,
    w: W * 0.5,
    h: 0.5,
    fontFace: 'Aptos Display',
    fontSize: 34,
    color: C.cyan,
    bold: true,
  });
  s.addText('Simbiose de Inteligencias Artificiais & Humanas', {
    x: 0.9,
    y: 2.8,
    w: W * 0.5,
    h: 0.4,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.text,
  });
  addGlassPanel(s, 0.82, 3.45, W * 0.48, 2.1);
  s.addText('Infraestrutura de orquestracao para agencias\ncom UX "tudo e conversa".', {
    x: 1.05,
    y: 3.68,
    w: W * 0.44,
    h: 0.8,
    fontFace: 'Aptos',
    fontSize: 18,
    color: C.text,
    bold: true,
  });
  s.addText(
    'Em minutos, entrega blueprint + identidade + copies + chatbot\ncom IAs especialistas e rastreabilidade.',
    {
      x: 1.05,
      y: 4.55,
      w: W * 0.44,
      h: 0.65,
      fontFace: 'Aptos',
      fontSize: 13,
      color: C.muted,
    }
  );
}

// Slide 2 - Problema
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'PROBLEMA', 'AGENCIAS NAO ESCALAM');
  addImageOrFallback(s, IMG.cardProblem, 0.75, 1.05, 6.3, 6.05, 'cardProblem');
  addGlassPanel(s, 7.25, 1.05, 5.35, 6.05);
  s.addText('Producao explodiu.\nO time nao acompanha.', {
    x: 7.55,
    y: 1.45,
    w: 4.9,
    h: 1.0,
    fontFace: 'Aptos Display',
    fontSize: 32,
    color: C.text,
    bold: true,
  });
  s.addText(
    'Agencias viraram fabricas: briefing -> criacao -> revisao -> ajustes.\nIsso consome energia, atrasa entrega e derruba margem.',
    {
      x: 7.6,
      y: 2.8,
      w: 4.9,
      h: 0.9,
      fontFace: 'Aptos',
      fontSize: 13,
      color: C.muted,
    }
  );
  s.addText('A dor real: perder controle quando IA entra como caixa-preta.', {
    x: 7.6,
    y: 4.0,
    w: 4.9,
    h: 0.6,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.cyan,
    bold: true,
  });
  s.addText('O futuro nao e substituir pessoas.\nE dar superpoderes para especialistas.', {
    x: 7.6,
    y: 5.1,
    w: 4.9,
    h: 0.9,
    fontFace: 'Aptos',
    fontSize: 15,
    color: C.text,
  });
  addFooter(s, 'TASKDUN', 'Pitch Deck');
}

// Slide 3 - Tese
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'TESE', 'SIA&H');
  addImageOrFallback(s, IMG.cardFear, 0.75, 1.05, 6.3, 6.05, 'cardFear');
  addImageOrFallback(s, IMG.cardAmplify, 7.25, 1.05, 5.35, 3.0, 'cardAmplify');
  addGlassPanel(s, 7.25, 4.2, 5.35, 2.9);
  s.addText('Simbiose, nao automacao.', {
    x: 7.55,
    y: 4.5,
    w: 4.9,
    h: 0.6,
    fontFace: 'Aptos Display',
    fontSize: 30,
    color: C.text,
    bold: true,
  });
  s.addText('IA e o caca.\nO humano e o piloto.', {
    x: 7.6,
    y: 5.15,
    w: 4.9,
    h: 0.65,
    fontFace: 'Aptos',
    fontSize: 16,
    color: C.cyan,
    bold: true,
  });
  s.addText('Taskdun transforma IA em time de especialistas com governanca e contexto.', {
    x: 7.6,
    y: 5.9,
    w: 4.9,
    h: 0.8,
    fontFace: 'Aptos',
    fontSize: 13,
    color: C.muted,
  });
  addFooter(s, 'TASKDUN — SIA&H', '');
}

// Slide 4 - Produto 3 min
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addImageOrFallback(s, IMG.bgPattern, 0, 0, W, H, 'bgPattern');
  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: W,
    h: H,
    fill: { color: C.bg, transparency: 24 },
    line: { color: C.bg, transparency: 100 },
  });
  addTopBar(s, 'PRODUTO', 'CONVERSA-FIRST');
  s.addText('Tudo e conversa.', {
    x: 0.95,
    y: 1.25,
    w: 8,
    h: 0.8,
    fontFace: 'Aptos Display',
    fontSize: 46,
    color: C.text,
    bold: true,
  });
  addGlassPanel(s, 0.95, 2.75, 6.3, 3.05);
  s.addText('3 MIN', {
    x: 1.25,
    y: 3.1,
    w: 5.5,
    h: 0.9,
    fontFace: 'Aptos Display',
    fontSize: 80,
    color: C.cyan,
    bold: true,
  });
  s.addText(
    'para gerar blueprint completo:\n• P.E.N.S.E.\n• Task Visual ID\n• Cards de copy\n• Taskbot',
    {
      x: 2.0,
      y: 4.0,
      w: 5.1,
      h: 1.6,
      fontFace: 'Aptos',
      fontSize: 14,
      color: C.text,
    }
  );
  addGlassPanel(s, 7.65, 1.15, 5.0, 5.85);
  addImageOrFallback(s, IMG.uiDashboard, 7.9, 1.38, 4.5, 1.65, 'uiDashboard');
  addImageOrFallback(s, IMG.uiPense, 7.9, 3.2, 4.5, 1.65, 'uiPense');
  addImageOrFallback(s, IMG.uiVisualId, 7.9, 5.02, 4.5, 1.65, 'uiVisualId');
  addFooter(s, 'TASKDUN', '');
}

// Slide 5 - Modulos
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'MODULOS DO MVP', 'COCKPIT');
  addSectionTitle(
    s,
    'Um cockpit para um time de IAs especialistas',
    'Estrategia -> identidade -> copies -> chatbot, com rastreabilidade.'
  );
  const y0 = 2.35;
  const hImg = 4.65;
  const gap = 0.28;
  const wImg = (W - 1.6 - 2 * gap) / 3;
  const x0 = 0.8;
  const tiles = [
    { title: 'Clientes / Onboarding', img: IMG.uiDashboard, label: 'uiDashboard' },
    { title: 'P.E.N.S.E. — Blueprint', img: IMG.uiPense, label: 'uiPense' },
    { title: 'Task Visual ID', img: IMG.uiVisualId, label: 'uiVisualId' },
  ];
  tiles.forEach((t, i) => {
    const x = x0 + i * (wImg + gap);
    addGlassPanel(s, x, y0, wImg, hImg);
    s.addText(t.title, {
      x: x + 0.25,
      y: y0 + 0.2,
      w: wImg - 0.5,
      h: 0.3,
      fontFace: 'Aptos',
      fontSize: 12,
      color: C.cyan,
      bold: true,
    });
    addImageOrFallback(s, t.img, x + 0.18, y0 + 0.58, wImg - 0.36, hImg - 0.76, t.label);
  });
  addFooter(s, 'TASKDUN', '');
}

// Slide 6 - Chat-first
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addImageOrFallback(s, IMG.bgHumanAi, 0, 0, W, H, 'bgHumanAi');
  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: W,
    h: H,
    fill: { color: C.bg, transparency: 25 },
    line: { color: C.bg, transparency: 100 },
  });
  addTopBar(s, 'EXPERIENCIA', 'CHAT-FIRST');
  addGlassPanel(s, 0.85, 1.05, 5.65, 6.05);
  s.addText('Taila CCM', {
    x: 1.15,
    y: 1.35,
    w: 5.1,
    h: 0.45,
    fontFace: 'Aptos Display',
    fontSize: 34,
    color: C.text,
    bold: true,
  });
  s.addText('Concierge de Mentes Criativas', {
    x: 1.15,
    y: 1.85,
    w: 5.1,
    h: 0.3,
    fontFace: 'Aptos',
    fontSize: 13,
    color: C.muted,
  });
  s.addText(
    '• Onboarding por conversa\n• Briefing guiado + contexto\n• Copiloto de CS e marketing\n• Conteudo + funis com governanca',
    {
      x: 1.15,
      y: 2.35,
      w: 5.2,
      h: 1.3,
      fontFace: 'Aptos',
      fontSize: 14,
      color: C.text,
    }
  );
  addGlassPanel(s, 6.8, 1.05, 5.75, 6.05);
  addImageOrFallback(s, IMG.uiChatbot, 7.05, 1.28, 5.25, 4.55, 'uiChatbot');
  addImageOrFallback(s, IMG.uiLogin, 7.05, 5.95, 5.25, 1.05, 'uiLogin');
  addFooter(s, 'TASKDUN', '');
}

// Slide 7 - Arquitetura
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'ARQUITETURA', 'ORQUESTRACAO');
  addSectionTitle(
    s,
    'Nexus: elo entre especialistas, geradores e frontend',
    'Multi-agente + RAG fechado por especialista + banco de dados.'
  );
  addGlassPanel(s, 0.8, 2.2, 5.5, 5.05);
  addImageOrFallback(s, IMG.diagram, 0.98, 2.42, 5.15, 4.62, 'diagram');
  addGlassPanel(s, 6.55, 2.2, 6.0, 5.05);
  s.addText('Componentes-chave', {
    x: 6.85,
    y: 2.5,
    w: 5.4,
    h: 0.4,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.cyan,
    bold: true,
  });
  s.addText(
    [
      '• Especialistas: estrategia, design/foto, copy, coder',
      '• Nexus: orquestra e valida consistencia',
      '• RAG fechado por especialista',
      '• Embeddings + memoria por projeto',
      '• Saidas: cards, artes, chatbots, mídia e blueprint',
    ].join('\n'),
    {
      x: 6.85,
      y: 3.0,
      w: 5.5,
      h: 2.2,
      fontFace: 'Aptos',
      fontSize: 13,
      color: C.text,
    }
  );
  s.addText('Governanca: rastreabilidade + historico + aprovacao.', {
    x: 6.85,
    y: 5.7,
    w: 5.5,
    h: 0.5,
    fontFace: 'Aptos',
    fontSize: 13,
    color: C.muted,
  });
  addFooter(s, 'TASKDUN', '');
}

// Slide 8 - Moat
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'MOAT', 'SISTEMA OPERACIONAL');
  addImageOrFallback(s, IMG.bgPattern, 0, 0.62, W, H - 0.62, 'bgPattern');
  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0.62,
    w: W,
    h: H - 0.62,
    fill: { color: C.bg, transparency: 42 },
    line: { color: C.bg, transparency: 100 },
  });
  addGlassPanel(s, 0.8, 1.05, 6.4, 6.05);
  s.addText('Moat: qualidade + controle + velocidade', {
    x: 1.1,
    y: 1.4,
    w: 5.8,
    h: 0.6,
    fontFace: 'Aptos Display',
    fontSize: 30,
    color: C.text,
    bold: true,
  });
  s.addText(
    [
      '• Multi-agente com validacao cruzada',
      '• RAG fechado por especialista',
      '• Conversa-first sem friccao',
      '• Infra de saida: cards, criativos e chatbots',
      '• Dogfooding: Taskdun operando no proprio sistema',
    ].join('\n'),
    {
      x: 1.1,
      y: 2.15,
      w: 6.0,
      h: 2.3,
      fontFace: 'Aptos',
      fontSize: 14,
      color: C.text,
    }
  );
  addImageOrFallback(s, IMG.cardAmplify, 7.55, 1.05, 5.0, 6.05, 'cardAmplify');
  addFooter(s, 'TASKDUN', '');
}

// Slide 9 - Mercado
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'MERCADO', 'BRASIL');
  addSectionTitle(s, 'Mercado grande, fragmentado e em aceleracao', 'Wedge inicial: agencias e consultorias de performance.');
  const cards = [
    { x: 0.8, y: 2.35, w: 4.15, h: 2.2, num: 'R$ 64,7B', label: 'compra de midia via agencias\n(2024 • +12,5%)' },
    { x: 5.05, y: 2.35, w: 4.15, h: 2.2, num: '≈ 4.000', label: 'agencias mapeadas\nno pais' },
    { x: 9.3, y: 2.35, w: 3.23, h: 2.2, num: 'R$ 37,9B', label: 'Digital AdSpend\n(2024 • +8%)' },
  ];
  cards.forEach((c) => {
    addGlassPanel(s, c.x, c.y, c.w, c.h);
    s.addText(c.num, {
      x: c.x + 0.35,
      y: c.y + 0.35,
      w: c.w - 0.7,
      h: 0.75,
      fontFace: 'Aptos Display',
      fontSize: 38,
      color: C.cyan,
      bold: true,
    });
    s.addText(c.label, {
      x: c.x + 0.35,
      y: c.y + 1.2,
      w: c.w - 0.7,
      h: 0.9,
      fontFace: 'Aptos',
      fontSize: 13,
      color: C.text,
    });
  });
  addGlassPanel(s, 0.8, 4.85, W - 1.6, 2.25);
  s.addText('Por que agora?', {
    x: 1.1,
    y: 5.1,
    w: 12,
    h: 0.35,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.cyan,
    bold: true,
  });
  s.addText(
    'IA barateou criacao de conteudo, mas aumentou o volume esperado.\nQuem tiver um "sistema operacional" de producao captura margem e velocidade.',
    {
      x: 1.1,
      y: 5.45,
      w: 12,
      h: 0.9,
      fontFace: 'Aptos',
      fontSize: 15,
      color: C.text,
    }
  );
  addFooter(s, 'TASKDUN', 'Fontes: CENP + IAB/Kantar');
}

// Slide 10 - Modelo de negocio
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'MODELO DE NEGOCIO', 'TASKCOINS');
  addSectionTitle(s, 'SaaS + moeda de aquisicao', 'Credito para previsibilidade + urgencia comercial.');
  addGlassPanel(s, 0.8, 2.2, 6.25, 5.0);
  s.addText('TaskCoins (pay-as-you-go)', {
    x: 1.1,
    y: 2.45,
    w: 5.8,
    h: 0.35,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.cyan,
    bold: true,
  });
  s.addText('100 TC  |  R$ 397  |  R$ 3,97/TC\n250 TC  |  R$ 947  |  R$ 3,79/TC\n700 TC  |  R$ 1.997|  R$ 2,85/TC', {
    x: 1.1,
    y: 3.0,
    w: 5.8,
    h: 1.8,
    fontFace: 'Aptos',
    fontSize: 15,
    color: C.text,
  });
  addGlassPanel(s, 7.25, 2.2, 5.28, 5.0);
  s.addText('SaaS com creditos incluidos', {
    x: 7.55,
    y: 2.45,
    w: 4.9,
    h: 0.35,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.cyan,
    bold: true,
  });
  s.addText(
    'Standard (12m): R$ 317/mes  |  R$ 1,59/TC\nPro (12m):      R$ 597/mes  |  R$ 1,49/TC\nStandard (6m):  R$ 397/mes  |  R$ 1,99/TC',
    {
      x: 7.55,
      y: 3.0,
      w: 4.9,
      h: 1.8,
      fontFace: 'Aptos',
      fontSize: 14,
      color: C.text,
    }
  );
  s.addText('Combina previsibilidade (SaaS) + aceleracao (packs).', {
    x: 7.55,
    y: 5.6,
    w: 4.9,
    h: 0.5,
    fontFace: 'Aptos',
    fontSize: 13,
    color: C.muted,
  });
  addFooter(s, 'TASKDUN', '');
}

// Slide 11 - GTM
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'GO-TO-MARKET', 'WEDGE: AGENCIAS');
  addSectionTitle(s, 'Land and expand dentro da operacao', 'Entramos pela dor de producao e viramos o OS do time.');
  const steps = [
    { t: 'LAND', d: 'P.E.N.S.E.\n(blueprint)', c: C.cyan },
    { t: 'EXPAND', d: 'Visual ID +\nCards de Copy', c: C.blue },
    { t: 'STICK', d: 'Taskbot + CS\n(Taila CCM)', c: C.amber },
    { t: 'SCALE', d: 'Moeda +\nplanos anuais', c: C.green },
  ];
  const x0 = 0.95;
  const y0 = 2.55;
  const w = 3.05;
  const gap = 0.35;
  steps.forEach((step, i) => {
    const x = x0 + i * (w + gap);
    addGlassPanel(s, x, y0, w, 3.0);
    s.addShape(pptx.ShapeType.roundRect, {
      x: x + 0.25,
      y: y0 + 0.3,
      w: w - 0.5,
      h: 0.48,
      radius: 0.1,
      fill: { color: step.c },
      line: { color: step.c },
    });
    s.addText(step.t, {
      x: x + 0.25,
      y: y0 + 0.38,
      w: w - 0.5,
      h: 0.3,
      fontFace: 'Aptos',
      fontSize: 12,
      color: '06101F',
      bold: true,
      align: 'center',
    });
    s.addText(step.d, {
      x: x + 0.3,
      y: y0 + 1.0,
      w: w - 0.6,
      h: 1.6,
      fontFace: 'Aptos',
      fontSize: 14,
      color: C.text,
      align: 'center',
    });
  });
  addGlassPanel(s, 0.95, 5.85, W - 1.9, 1.35);
  s.addText('Canais: comunidades de marketing • parcerias white-label • conteudo dogfooding • indicacao', {
    x: 1.25,
    y: 6.3,
    w: 12,
    h: 0.5,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.text,
  });
  addFooter(s, 'TASKDUN', '');
}

// Slide 12 - Visao
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addImageOrFallback(s, IMG.bgPattern, 0, 0, W, H, 'bgPattern');
  s.addShape(pptx.ShapeType.rect, {
    x: 0,
    y: 0,
    w: W,
    h: H,
    fill: { color: C.bg, transparency: 28 },
    line: { color: C.bg, transparency: 100 },
  });
  addTopBar(s, 'VISAO', 'SISTEMA OPERACIONAL');
  addSectionTitle(s, 'OS de orquestracao para trabalho intelectual', 'Marketing e o wedge. O framework e vertical-agnostico.');
  addGlassPanel(s, 0.8, 2.25, W - 1.6, 4.85);
  s.addText('• Marketing   • Vendas   • Customer Success\n• Design/Conteudo   • Operacoes   • Treinamento\n• Juridico   • RH   • Financeiro', {
    x: 1.2,
    y: 2.95,
    w: W - 2.4,
    h: 2.0,
    fontFace: 'Aptos',
    fontSize: 22,
    color: C.text,
    align: 'center',
  });
  s.addText('Padrao: especialistas + orquestracao + contexto + auditoria.', {
    x: 1.1,
    y: 5.2,
    w: W - 2.2,
    h: 0.5,
    fontFace: 'Aptos',
    fontSize: 16,
    color: C.cyan,
    bold: true,
    align: 'center',
  });
  s.addText('SIA&H coloca o humano como lider do processo — sempre.', {
    x: 1.1,
    y: 5.75,
    w: W - 2.2,
    h: 0.4,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.muted,
    align: 'center',
  });
  addFooter(s, 'TASKDUN', '');
}

// Slide 13 - Ask
{
  const s = pptx.addSlide();
  s.background = { color: C.bg };
  addTopBar(s, 'PROXIMOS PASSOS', 'CAPTACAO');
  addImageOrFallback(s, IMG.cardMovement, 0.75, 1.05, 6.3, 6.05, 'cardMovement');
  addGlassPanel(s, 7.25, 1.05, 5.35, 6.05);
  s.addText('Captacao (placeholder)', {
    x: 7.55,
    y: 1.4,
    w: 4.9,
    h: 0.5,
    fontFace: 'Aptos Display',
    fontSize: 28,
    color: C.text,
    bold: true,
  });
  s.addText('R$ X,0M — pre-seed/seed', {
    x: 7.55,
    y: 1.95,
    w: 4.9,
    h: 0.35,
    fontFace: 'Aptos',
    fontSize: 14,
    color: C.cyan,
    bold: true,
  });
  s.addText(
    'Uso: hardening de produto, GTM com agencias,\nexpansao de bibliotecas RAG e automacoes de workflow.',
    {
      x: 7.55,
      y: 3.0,
      w: 4.9,
      h: 1.2,
      fontFace: 'Aptos',
      fontSize: 13,
      color: C.text,
    }
  );
  s.addText('Contato: nome@email • taskdun.ai', {
    x: 7.55,
    y: 5.95,
    w: 4.9,
    h: 0.35,
    fontFace: 'Aptos',
    fontSize: 12,
    color: C.muted,
  });
  addFooter(s, 'TASKDUN', '');
}

pptx
  .writeFile({ fileName: OUTPUT_FILE })
  .then(() => {
    console.log(`Deck gerado: ${OUTPUT_FILE}`);
    const missing = Object.entries(IMG)
      .filter(([, v]) => !v)
      .map(([k]) => k);
    if (missing.length) {
      console.log('\nAssets ausentes (substituidos por placeholders):');
      missing.forEach((m) => console.log(`- ${m}`));
      console.log(`\nDica: coloque os arquivos em ${ASSETS_DIR}`);
    }
  })
  .catch((err) => {
    console.error('Erro ao gerar o deck:', err);
    process.exitCode = 1;
  });
