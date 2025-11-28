import { fileURLToPath } from 'url';
import { Blob } from 'buffer';
import fs from 'fs';
import path from 'path';
import natural from 'natural';
import sw from 'stopword';

// Polyfill File API for Node 18
if (!global.File) {
  global.File = class File extends Blob {
    constructor(parts, filename, properties) {
      super(parts, properties);
      this.name = filename;
    }
  };
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const OUTPUT_FILE = path.join(__dirname, '../assets/data.json');

// Meliuz App IDs
const GPLAY_ID = 'br.com.meliuz';
const APPLE_ID = '993672585';

async function fetchReviews() {
  console.log('Fetching reviews...');

  // Dynamic imports to ensure polyfill is applied first
  const { default: gplay } = await import('google-play-scraper');
  const { default: store } = await import('app-store-scraper');

  try {
    // Fetch Google Play Reviews
    const gplayReviews = await gplay.reviews({
      appId: GPLAY_ID,
      lang: 'pt',
      country: 'br',
      sort: gplay.sort.NEWEST,
      num: 200 // Fetch 200 reviews
    });

    const gplayData = gplayReviews.data.map(r => ({
      text: r.text,
      score: r.score,
      date: r.date,
      source: 'android'
    }));
    console.log(`Fetched ${gplayData.length} Google Play reviews.`);

    // Fetch App Store Reviews
    const appleReviews = await store.reviews({
      id: APPLE_ID,
      country: 'br',
      sort: store.sort.RECENT,
      page: 1
    });

    const appleData = appleReviews.map(r => ({
      text: r.text,
      score: r.score,
      date: r.updated, // App store uses 'updated'
      source: 'ios'
    }));
    console.log(`Fetched ${appleData.length} App Store reviews.`);

    return [...gplayData, ...appleData];

  } catch (error) {
    console.error('Error fetching reviews:', error);
    return [];
  }
}

function processReviews(reviews) {
  console.log('Processing reviews...');
  const tokenizer = new natural.WordTokenizer();

  // Custom stopwords (Portuguese) + common irrelevant words
  const customStopwords = [
    'o', 'a', 'os', 'as', 'um', 'uma', 'uns', 'umas',
    'de', 'do', 'da', 'dos', 'das', 'em', 'no', 'na', 'nos', 'nas',
    'e', 'que', 'é', 'para', 'com', 'não', 'se', 'por', 'mais', 'como',
    'mas', 'foi', 'ao', 'ele', 'ela', 'me', 'te', 'isso', 'esse', 'essa',
    'muito', 'bom', 'app', 'aplicativo', 'meliuz', 'méliuz', 'pra', 'tá',
    'ter', 'ser', 'está', 'são', 'pelo', 'pela', 'estou', 'estava',
    'quando', 'onde', 'quem', 'qual', 'quais', 'porque', 'porquê',
    'então', 'logo', 'pois', 'assim', 'cada', 'todo', 'toda', 'todos', 'todas',
    'outra', 'outro', 'outros', 'outras', 'mesmo', 'mesma', 'mesmos', 'mesmas',
    'já', 'ainda', 'agora', 'sempre', 'nunca', 'jamais', 'sim', 'não', 'talvez',
    'tudo', 'nada', 'algo', 'alguém', 'ninguém', 'coisa', 'coisas',
    'fazer', 'feito', 'faz', 'fiz', 'fizeram', 'fazendo',
    'usar', 'uso', 'usa', 'usando', 'usado',
    'dia', 'dias', 'hoje', 'ontem', 'amanhã',
    'melhor', 'pior', 'ótimo', 'péssimo', 'excelente', 'ruim',
    'gostei', 'gosto', 'gosta', 'gostam', 'gostamos',
    'nota', 'estrelas', 'estrela', 'dar', 'dando', 'deu',
    'ok', 'top', 'show', 'legal', 'bem', 'mal', 'aqui', 'ali', 'lá',
    'só', 'apenas', 'somente', 'único', 'única',
    'vez', 'vezes', 'hora', 'horas', 'minuto', 'minutos',
    'ano', 'anos', 'mês', 'meses', 'semana', 'semanas',
    'cashback', 'dinheiro', 'volta', 'receber', 'compra', 'compras'
  ];

  const allWords = [];
  const wordCounts = {};
  const bigramCounts = {};

  reviews.forEach(review => {
    if (!review.text) return;

    const tokens = tokenizer.tokenize(review.text.toLowerCase());
    const filteredTokens = sw.removeStopwords(tokens, [...sw.por, ...sw.porBr, ...customStopwords]);

    // Process single words
    filteredTokens.forEach(word => {
      if (word.length > 2) {
        if (!wordCounts[word]) {
          wordCounts[word] = { count: 0, ios: 0, android: 0 };
        }
        wordCounts[word].count++;
        wordCounts[word][review.source]++;
      }
    });

    // Process Bigrams
    const bigrams = natural.NGrams.bigrams(filteredTokens);
    bigrams.forEach(bigram => {
      const phrase = bigram.join(' ');
      if (phrase.length > 4) { // Ignore very short phrases
        if (!bigramCounts[phrase]) {
          bigramCounts[phrase] = { count: 0, ios: 0, android: 0 };
        }
        bigramCounts[phrase].count++;
        bigramCounts[phrase][review.source]++;
      }
    });
  });

  // Sort and format stats
  const formatStats = (counts) => Object.entries(counts)
    .sort(([, a], [, b]) => b.count - a.count)
    .slice(0, 100)
    .map(([word, stats]) => ({ word, ...stats }));

  return {
    reviews: reviews,
    wordStats: formatStats(wordCounts),
    bigramStats: formatStats(bigramCounts)
  };
}

async function main() {
  const reviews = await fetchReviews();
  const data = processReviews(reviews);

  fs.writeFileSync(OUTPUT_FILE, JSON.stringify(data, null, 2));
  console.log(`Data saved to ${OUTPUT_FILE}`);
}

main();
