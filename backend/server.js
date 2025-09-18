const express = require('express');
const cors = require('cors');
const puppeteer = require('puppeteer');
const fs = require('fs');
const path = require('path');
const axios = require('axios');
const iniciarAutomacao = require('./automacao');
const app = express();
const port = 3000;

// Middleware para permitir requisições CORS
app.use(cors());
app.use(express.json());

// Servindo o frontend diretamente do caminho especificado
const frontendPath = path.join(__dirname, 'frontend', 'build'); // Altere para a pasta de build do React
app.use(express.static(frontendPath));

// Rota principal para o frontend
app.get('/', (req, res) => {
  res.sendFile(path.join(frontendPath, 'index.html'));
});

// Variáveis globais para gerenciar o navegador e a página
let browserInstance = null;
let pageInstance = null;

// Variável global para controlar o estado da automação
let isAutomationRunning = false;

// URL do Web App do Google Apps Script
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbxkGO_1x805a45IlJlpWS-jjIMKroP0u4LG0BA16Z2yne2OWQO2T7_HXytzvCW-LsEB/exec';

// Função para enviar os dados do formulário para o Web App
async function enviarDadosFormulario(data) {
  try {
    console.log('Enviando dados do formulário para o Web App...');

    const response = await axios.post(SHEET_URL, {
      action: 'post_data',
      codigoNF: data.codigoNF,
      numeroNF: data.numeroNF,
      codigoItem: data.codigoItem,
      valorItem: data.valorUnitario,
      valorIPI: data.ipi || '0.00',
      quantidadeLotes: data.quantidadeLotes,
      quantidadeItens: data.itensPorLote,
    });

    console.log('Resposta do Web App:', response.data);

    if (response.data.includes('sucesso')) {
      console.log('Dados do formulário enviados com sucesso!');
    } else {
      console.error('Erro ao enviar dados do formulário: Resposta inesperada.');
    }
  } catch (error) {
    console.error('Erro ao enviar dados do formulário:', error.message);
  }
}

// Função para atualizar o status no Web App
async function atualizarStatus(codigoNF, novoStatus) {
  try {
    console.log(`Atualizando status para "${novoStatus}" no Web App...`);

    const response = await axios.post(SHEET_URL, {
      action: 'update_status', // Defina uma nova ação no Web App para atualizar o status
      codigoNF: codigoNF,
      novoStatus: novoStatus,
    });

    console.log('Resposta do Web App:', response.data);

    if (response.data.includes('sucesso')) {
      console.log('Status atualizado com sucesso!');
    } else {
      console.error('Erro ao atualizar status: Resposta inesperada.');
    }
  } catch (error) {
    console.error('Erro ao atualizar status:', error.message);
  }
}

// Endpoint para realizar o login
app.post('/login', async (req, res) => {
  try {
    // Inicializa o navegador Puppeteer
    if (!browserInstance) {
      browserInstance = await puppeteer.launch({
        headless: false, // Mantém o navegador visível
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--start-maximized', // Maximiza a janela ao iniciar
          '--window-size=1920,1080' // Define a resolução Full HD
        ],
        defaultViewport: null // Remove o viewport padrão para permitir fullscreen
      });
    }

    // Verifica se já existe uma aba aberta; caso contrário, cria uma nova
    const pages = await browserInstance.pages();
    pageInstance = pages.length > 0 ? pages[0] : await browserInstance.newPage();

    // Configura a página
    await pageInstance.setViewport({ width: 1920, height: 1080 });
    await pageInstance.evaluate(() => {
      document.body.style.zoom = "1"; // Garante que o zoom esteja em 100%
    });

    // Carrega a sessão de login
    const cookiesPath = path.join(__dirname, 'cookies.json');
    if (fs.existsSync(cookiesPath)) {
      const cookies = JSON.parse(await fs.promises.readFile(cookiesPath, 'utf8'));
      await pageInstance.setCookie(...cookies);
      console.log('Sessão de login carregada com sucesso!');
    } else {
      console.log('Não foi possível encontrar a sessão de login salva.');
    }

    // Navega para a página de login
    await pageInstance.goto('https://revan-estoque.brisanet.net.br/#/estoque/home', {
      waitUntil: 'networkidle0',
    });

    res.json({ success: true, message: 'Página de login carregada.' });
  } catch (error) {
    console.error('Erro ao iniciar o login:', error.message);
    res.status(500).json({ success: false, message: 'Erro ao iniciar o login.' });
  }
});

// Endpoint para iniciar a automação
app.post('/iniciar-automacao', async (req, res) => {
  try {
    if (!pageInstance) {
      return res.status(400).json({
        status: 'error',
        message: 'Você precisa fazer login antes de iniciar a automação.',
      });
    }

    const { codigoNF, numeroNF, codigoItem, valorUnitario, ipi, quantidadeLotes, itensPorLote, tipoCadastro, series } = req.body;

    if (!codigoNF || !numeroNF || !codigoItem || !valorUnitario || !quantidadeLotes || !itensPorLote) {
      return res.status(400).json({ status: 'error', message: 'Todos os campos são obrigatórios' });
    }

    // Verifica se o tipo de cadastro é CSV e se as séries foram enviadas
    if (tipoCadastro === 'csv' && (!series || !Array.isArray(series) || series.length === 0)) {
      return res.status(400).json({ 
        status: 'error', 
        message: 'Arquivo CSV com séries é obrigatório para o cadastro via CSV' 
      });
    }

    // Inicia o cronômetro
    const startTime = Date.now();

    try {
      // Define o estado da automação como ativo
      isAutomationRunning = true;

      if (tipoCadastro === 'planilhas') {
        // Envia os dados do formulário para o Web App (aba "base") - apenas para o tipo planilhas
        await enviarDadosFormulario({
          codigoNF,
          numeroNF,
          codigoItem,
          valorUnitario,
          ipi,
          quantidadeLotes,
          itensPorLote,
        });
      }

      // Executa a automação com base no tipo selecionado
      const resultado = await iniciarAutomacao({
        page: pageInstance,
        codigoNF,
        numeroNF,
        codigoItem,
        valorUnitario,
        ipi: ipi || '0.00',
        quantidadeLotes: parseInt(quantidadeLotes),
        itensPorLote: parseInt(itensPorLote),
        isAutomationRunning: () => isAutomationRunning,
        tipoCadastro, // Passa o tipo de cadastro
        series: tipoCadastro === 'csv' ? series : null, // Passa as séries do CSV quando aplicável
      });

      // Calcula o tempo total
      const endTime = Date.now();
      const totalTimeInSeconds = Math.floor((endTime - startTime) / 1000);

      // Formata o tempo em horas, minutos e segundos
      const hours = Math.floor(totalTimeInSeconds / 3600);
      const minutes = Math.floor((totalTimeInSeconds % 3600) / 60);
      const seconds = totalTimeInSeconds % 60;
      const formattedTime = `${hours}h ${minutes}m ${seconds}s`;

      // Calcula o total de itens processados
      const totalItensProcessados = parseInt(quantidadeLotes) * parseInt(itensPorLote);

      // Atualiza o status no Web App para "ENTRADA REALIZADA COM SUCESSO" (apenas para tipo planilhas)
      if (tipoCadastro === 'planilhas') {
        await atualizarStatus(codigoNF, 'ENTRADA REALIZADA COM SUCESSO');
      }

      // Fecha o navegador após a automação
      if (browserInstance) {
        await browserInstance.close();
        browserInstance = null;
        pageInstance = null;
      }

      // Retorna os dados ao frontend
      res.json({
        status: 'success',
        message: 'Automação concluída com sucesso!',
        totalItensProcessados,
        totalTimeFormatted: formattedTime,
      });
    } catch (error) {
      // Em caso de erro, atualiza o status no Web App para "TIVEMOS UM ERRO NA AUTOMAÇÃO" (apenas para tipo planilhas)
      if (tipoCadastro === 'planilhas') {
        await atualizarStatus(codigoNF, 'TIVEMOS UM ERRO NA AUTOMAÇÃO');
      }
      throw error; // Relança o erro para ser tratado abaixo
    } finally {
      // Define o estado da automação como inativo
      isAutomationRunning = false;
    }
  } catch (error) {
    console.error('Erro na automação:', error);
    res.status(500).json({ status: 'error', message: error.message || 'Erro interno do servidor' });
  }
});

// Endpoint para cancelar a automação
app.post('/cancelar-automacao', async (req, res) => {
  try {
    // Define o estado da automação como inativo
    isAutomationRunning = false;

    if (browserInstance) {
      await browserInstance.close();
      browserInstance = null;
      pageInstance = null;
    }
    res.json({ status: 'success', message: 'Automação cancelada com sucesso.' });
  } catch (error) {
    console.error('Erro ao cancelar a automação:', error);
    res.status(500).json({ status: 'error', message: 'Erro ao cancelar a automação.' });
  }
});

// Endpoint para encerrar o programa completamente
app.post('/encerrar-programa', async (req, res) => {
  try {
    console.log('Solicitação para encerrar o programa recebida.');
    
    // Fecha o navegador se estiver aberto
    if (browserInstance) {
      await browserInstance.close();
      browserInstance = null;
      pageInstance = null;
    }
    
    // Envia resposta antes de encerrar
    res.json({ status: 'success', message: 'Encerrando o programa.' });
    
    // Aguarda um momento para garantir que a resposta seja enviada
    setTimeout(() => {
      console.log('Encerrando o processo...');
      process.exit(0);
    }, 1000);
  } catch (error) {
    console.error('Erro ao encerrar o programa:', error);
    res.status(500).json({ status: 'error', message: 'Erro ao encerrar o programa.' });
    
    // Tenta encerrar mesmo com erro
    setTimeout(() => {
      process.exit(1);
    }, 1000);
  }
});

// Fecha o navegador ao encerrar o servidor
process.on('exit', async () => {
  if (browserInstance) await browserInstance.close();
});

// Inicia o servidor backend
app.listen(port, () => {
  console.log(`Servidor backend rodando em http://localhost:${port}`);
});