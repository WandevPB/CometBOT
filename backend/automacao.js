const puppeteer = require('puppeteer'); // Puppeteer para automação no navegador
const axios = require('axios'); // Para interagir com a API da planilha Google Sheets
const fs = require('fs').promises; // Para manipular arquivos (ex.: cookies.json)
const path = require('path'); // Para trabalhar com caminhos de arquivos

// URL da planilha para obter os dados dos itens
const SHEET_URL = 'https://script.google.com/macros/s/AKfycbxkGO_1x805a45IlJlpWS-jjIMKroP0u4LG0BA16Z2yne2OWQO2T7_HXytzvCW-LsEB/exec';

// Função para salvar a sessão de login
async function salvarSessaoLogin(page) {
  const cookiesPath = path.join(__dirname, 'cookies.json');
  const cookies = await page.cookies();
  await fs.writeFile(cookiesPath, JSON.stringify(cookies, null, 2));
  console.log('Sessão de login salva com sucesso!');
}

// Função para carregar a sessão de login
async function carregarSessaoLogin(page) {
  const cookiesPath = path.join(__dirname, 'cookies.json');
  if (await fs.access(cookiesPath).then(() => true).catch(() => false)) {
    const cookies = JSON.parse(await fs.readFile(cookiesPath, 'utf8'));
    await page.setCookie(...cookies);
    console.log('Sessão de login carregada com sucesso!');
  } else {
    console.log('Não foi possível encontrar a sessão de login salva.');
  }
}

// Função para obter os dados da planilha
async function obterDadosPlanilha(loteAtual) {
  try {
    console.log(`Iniciando obtenção de dados da planilha para o lote "${loteAtual}"...`);
    const response = await axios.get(SHEET_URL, {
      params: { action: 'get_items', aba: loteAtual },
    });
    if (Array.isArray(response.data)) {
      console.log(`Dados obtidos com sucesso para o lote "${loteAtual}". Total de itens: ${response.data.length}.`);
      return response.data.map((item, index) => ({
        linha: index + 1,
        serie: item[0],
        mac: item[1],
        status: item[2] || '',
      }));
    } else {
      console.error('Dados da resposta não são um array.');
      return [];
    }
  } catch (error) {
    console.error(`Erro ao obter dados da planilha para o lote "${loteAtual}":`, error.message);
    return [];
  }
}

// Função para marcar uma linha como lançada na planilha
async function marcarLinhaComoLancada(aba, serie) {
  try {
    console.log(`Marcando linha com série "${serie}" na aba "${aba}" como lançada...`);
    const response = await axios.post(SHEET_URL, {
      action: 'mark_as_done',
      aba: aba,
      serie: serie,
    });
    if (response.data.includes('sucesso')) {
      console.log(`Linha com o número de série "${serie}" marcada como lançada com sucesso!`);
      return true;
    } else {
      console.error(`Erro ao marcar linha com série "${serie}": Resposta inesperada.`);
      return false;
    }
  } catch (error) {
    console.error(`Erro ao marcar linha com série "${serie}" na aba "${aba}":`, error.message);
    return false;
  }
}

// Função de delay
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Função principal de automação
async function iniciarAutomacao({ page, codigoNF, numeroNF, codigoItem, valorUnitario, ipi, quantidadeLotes, itensPorLote, isAutomationRunning, tipoCadastro, series }) {
  let loteAtual = 1;
  let totalItensProcessados = 0;

  while (true) {
    try {
      // Início da automação: navegação inicial e configuração
      try {
        await page.goto('https://revan-estoque.brisanet.net.br/#/estoque/notas_fiscais/nf/liste', { waitUntil: 'networkidle0' });
        // Limpar filtros
        console.log('Limpando filtros...');
        await page.waitForSelector('button.space-between.ant-btn.ant-btn-default', { timeout: 5000 });
        await page.click('button.space-between.ant-btn.ant-btn-default');
        await delay(500);

        // Inserir código da NF
        console.log(`Inserindo código da NF: ${codigoNF}`);
        await page.waitForSelector('input.ant-input-number-input', { timeout: 5000 });
        await page.focus('input.ant-input-number-input');
        await page.keyboard.type(codigoNF.toString());
        await delay(500);

        // Atualizar lista
        console.log('Atualizando lista...');
        const linkCodigoNF = `a[href="#/estoque/notas_fiscais/nf/sobre/${codigoNF}"]`;
        await page.click('button.ant-btn.filter-button-3.ant-btn-default i.anticon-sync');
        await page.waitForSelector(linkCodigoNF, { timeout: 5000 });
        await page.click(linkCodigoNF);
        await delay(500);

        // Listar itens
        console.log('Listando itens...');
        await page.click('i.anticon.anticon-ordered-list');
        await page.waitForSelector('span.ant-select-selection__clear i.anticon-close-circle', { timeout: 5000 });
        await page.click('span.ant-select-selection__clear i.anticon-close-circle');
        await delay(3000);
        console.log('Processo reiniciado com sucesso.');
      } catch (error) {
        console.error('Erro ao reiniciar o processo:', error.message);
        throw error; // Propaga o erro
      }

      // Carregar sessão de login (se existir)
      await carregarSessaoLogin(page);

      // Decidir o processamento com base no tipo de cadastro
      if (tipoCadastro === 'csv') {
        // Lógica para cadastro apenas com série via CSV
        console.log('Iniciando cadastro via CSV com séries...');
        
        // Validar se temos séries para processar
        if (!series || series.length === 0) {
          console.error('Nenhuma série encontrada no CSV para processamento!');
          throw new Error('Nenhuma série encontrada no CSV para processamento!');
        }
        
        // Estamos sempre trabalhando com apenas 1 lote no modo CSV
        const itensReaisPorLote = Math.min(itensPorLote, series.length);
        console.log(`Processando ${itensReaisPorLote} séries do CSV.`);
        
        // Processo de clique nas coordenadas (igual ao fluxo normal)
        await page.mouse.click(281, 375, { button: 'left' });
        console.log('Clique nas coordenadas X-281 e Y-375 realizado com sucesso!');
        await delay(800);
        await page.keyboard.press('ArrowDown');
        await delay(500);
        await page.keyboard.press('Enter');
        await delay(1000);
        await page.mouse.click(970, 375, { button: 'left' });
        await delay(1000);
        await page.keyboard.type(codigoItem);
        await delay(10000); // Tempo maior para seleção do item
        await page.keyboard.press('ArrowDown');
        await delay(500);
        await page.keyboard.press('Enter');
        await delay(1000);

        // Preencher quantidade
        console.log(`Preenchendo quantidade: ${itensReaisPorLote}`);
        await page.waitForSelector('input[placeholder="Quantidade"]');
        await page.click('input[placeholder="Quantidade"]');
        await page.keyboard.type(itensReaisPorLote.toString());
        await delay(1000);

        // Preencher valor unitário
        console.log(`Preenchendo valor unitário: ${valorUnitario}`);
        await page.waitForSelector('input[placeholder="00.00"]');
        await page.click('input[placeholder="00.00"]');
        await page.keyboard.type(valorUnitario.toString());
        await page.keyboard.press('Tab');
        await delay(1000);

        // Preencher IPI (se fornecido)
        if (ipi && ipi !== '0.00') {
          console.log(`Preenchendo IPI: ${ipi}`);
          await page.keyboard.type(ipi.toString()); // Preenche o IPI diretamente
          await delay(1000);
        }

        // Criar lote
        console.log('Criando lote...');
        await page.click('span.center.ng-star-inserted button.ant-btn.ant-btn-primary');
        await delay(1000);
        
        // Preencher número do lote (numeroNF + "01") 
        const numeroLote = `${numeroNF}01`;
        console.log(`Preenchendo número do lote: ${numeroLote}`);
        
        try {
          // Aguardar o campo de entrada do número do lote aparecer
          await page.waitForSelector('input[placeholder="N° do Lote"]', { timeout: 5000 });
          await page.focus('input[placeholder="N° do Lote"]');
          await page.keyboard.type(numeroLote);
          await delay(500);
          
          // Adicionar lote - clicar no botão de adicionar (ícone +)
          console.log('Adicionando lote...');
          await page.click('button.ant-btn.ng-star-inserted.ant-btn-primary.ant-btn-round.ant-btn-icon-only');
          await delay(1000);
          
          // Confirmar criação do lote (botão "Confirmar" ou "Criar Lote")
          console.log('Confirmando criação do lote...');
          
          // Tentar diferentes seletores para o botão de confirmar
          const confirmButtons = [
            'button.ant-btn.ant-btn-primary.ng-star-inserted',
            'button.ant-btn.ant-btn-primary',
            'button:contains("Confirmar")',
            'button:contains("Criar")'
          ];
          
          let confirmButtonFound = false;
          for (const buttonSelector of confirmButtons) {
            try {
              if (buttonSelector.includes(':contains')) {
                const buttonText = buttonSelector.match(/:contains\("([^"]+)"\)/)[1].toLowerCase();
                const button = await page.evaluate((text) => {
                  const buttons = Array.from(document.querySelectorAll('button'));
                  return buttons.find(b => b.textContent.toLowerCase().includes(text)) !== undefined;
                }, buttonText);
                
                if (button) {
                  await page.evaluate((text) => {
                    const buttons = Array.from(document.querySelectorAll('button'));
                    const button = buttons.find(b => b.textContent.toLowerCase().includes(text));
                    if (button) button.click();
                  }, buttonText);
                  confirmButtonFound = true;
                  break;
                }
              } else {
                const exists = await page.$(buttonSelector);
                if (exists) {
                  await page.click(buttonSelector);
                  confirmButtonFound = true;
                  break;
                }
              }
            } catch (err) {
              console.log(`Erro ao tentar clicar no botão ${buttonSelector}:`, err.message);
            }
          }
          
          if (!confirmButtonFound) {
            console.warn('Não foi possível encontrar o botão de confirmar a criação do lote. Tentando continuar...');
            // Tirar screenshot para diagnóstico
            await page.screenshot({ path: 'lote_confirmation_missing.png' });
          }
          
          // Esperar um tempo maior para garantir que a página carregue completamente
          await delay(5000);
          
        } catch (error) {
          console.error('Erro durante a criação do lote:', error.message);
          // Tirar screenshot para diagnóstico do erro
          await page.screenshot({ path: 'lote_creation_error.png' });
          throw new Error(`Erro na criação do lote: ${error.message}`);
        }
        
        // Tentar localizar e clicar no botão "Adicionar Série" ou similar após a criação do lote
        console.log('Procurando botão para adicionar séries...');
        
        // Lista de possíveis seletores para o botão de adicionar série
        const botaoSeletores = [
          'button:contains("Adicionar Série")',
          'button:contains("adicionar série")',
          'button:contains("Adicionar")',
          'button.ant-btn-primary',
          'button.add-button',
          'i.anticon-plus-circle'
        ];
        
        let botaoEncontrado = false;
        
        // Tentar cada seletor
        for (const seletor of botaoSeletores) {
          try {
            // Usando evaluate para encontrar botões pelo texto contido
            if (seletor.includes(':contains')) {
              const textoBusca = seletor.match(/"([^"]+)"/)[1].toLowerCase();
              
              const botaoAdicionar = await page.evaluate((texto) => {
                const botoes = Array.from(document.querySelectorAll('button'));
                const botao = botoes.find(b => 
                  b.textContent && b.textContent.toLowerCase().includes(texto)
                );
                if (botao) {
                  const rect = botao.getBoundingClientRect();
                  return { 
                    encontrado: true, 
                    x: rect.x + rect.width/2, 
                    y: rect.y + rect.height/2
                  };
                }
                return { encontrado: false };
              }, textoBusca);
              
              if (botaoAdicionar.encontrado) {
                console.log(`Botão de adicionar série encontrado pelo texto "${textoBusca}"`);
                await page.mouse.click(botaoAdicionar.x, botaoAdicionar.y);
                botaoEncontrado = true;
                await delay(1000);
                break;
              }
            } else {
              // Tentativa direta pelo seletor
              const existe = await page.$(seletor);
              if (existe) {
                console.log(`Botão de adicionar série encontrado pelo seletor "${seletor}"`);
                await page.click(seletor);
                botaoEncontrado = true;
                await delay(1000);
                break;
              }
            }
          } catch (error) {
            console.log(`Erro ao procurar botão com seletor ${seletor}:`, error.message);
          }
        }
        
        if (!botaoEncontrado) {
          console.log('Botão de adicionar série não encontrado. Tentando método alternativo...');
          // Tirar screenshot para diagnóstico
          await page.screenshot({ path: 'tela_sem_botao.png' });
        }
        
        // Processar séries do CSV diretamente
        try {
          // Aguardar que o modal de inserção de série seja exibido
          console.log('Aguardando modal de inserção de série...');
          
          // Usar vários seletores para tentar encontrar o input de número de série
          const serieSelectors = [
            // Seletor específico baseado no HTML fornecido
            'input[placeholder="Número de série"].ant-input',
            'input.ant-input[placeholder="Número de série"]',
            'input[nz-input][placeholder="Número de série"]',
            // Seletores genéricos como fallback
            'div.card-content input[placeholder="Número de Série"]',
            'input[placeholder="Número de Série"]',
            'input[placeholder="Número de série"]',
            'input[placeholder*="Série"]',
            'input[placeholder*="serie"]',
            '.card-content input',
            // Seletores CSS extremamente específicos
            'input._ngcontent-c29[nz-input][placeholder="Número de série"]',
            'input.ant-input.ng-pristine.ng-valid.ng-star-inserted.ng-touched'
          ];
          
          let serieInput = null;
          for (const selector of serieSelectors) {
            try {
              console.log(`Tentando encontrar o input com o seletor: ${selector}`);
              // Esperar com timeout reduzido para cada tentativa
              await page.waitForSelector(selector, { timeout: 2000 });
              serieInput = selector;
              console.log(`Input encontrado com o seletor: ${selector}`);
              break;
            } catch (e) {
              console.log(`Seletor ${selector} não encontrado. Tentando o próximo...`);
            }
          }
          
          if (!serieInput) {
            console.log('Tentando encontrar o campo de série diretamente via JavaScript...');
            try {
              // Usar JavaScript para encontrar o input pelo texto do placeholder
              const inputFound = await page.evaluate(() => {
                const inputs = Array.from(document.querySelectorAll('input'));
                // Encontrar qualquer input com placeholder contendo "série" ou "serie"
                const serieInput = inputs.find(input => 
                  input.placeholder && 
                  (input.placeholder.toLowerCase().includes('série') || input.placeholder.toLowerCase().includes('serie'))
                );
                
                if (serieInput) {
                  // Clicar no elemento para receber foco
                  serieInput.focus();
                  // Destacar visualmente para debug
                  serieInput.style.border = '2px solid red';
                  return true;
                }
                
                return false;
              });
              
              if (inputFound) {
                console.log('Campo de série encontrado e focado via JavaScript!');
                // Continuar o processamento, agora com o elemento já focado
                for (let i = 0; i < series.length; i++) {
                  // Verificar se a automação deve continuar
                  if (!isAutomationRunning()) {
                    console.log('Automação cancelada pelo usuário!');
                    throw new Error('Automação cancelada pelo usuário!');
                  }
                  
                  const serie = series[i];
                  console.log(`Processando série ${i+1}/${series.length}: ${serie}`);
                  
                  try {
                    // Limpar o campo com cliques e backspaces
                    await page.evaluate(() => {
                      const activeElement = document.activeElement;
                      if (activeElement && activeElement.tagName === 'INPUT') {
                        activeElement.value = '';
                      }
                    });
                    
                    // Enviar uma sequência de backspaces para garantir que o campo está vazio
                    for (let i = 0; i < 30; i++) {
                      await page.keyboard.press('Backspace');
                    }
                    
                    // Digitar a nova série
                    await page.keyboard.type(serie);
                    await delay(500);
                    
                    // Pressionar tab e depois enter para confirmar
                    await page.keyboard.press('Tab');
                    await delay(300);
                    await page.keyboard.press('Enter');
                    await delay(1000);
                    
                    console.log(`Série ${serie} processada.`);
                    totalItensProcessados++;
                  } catch (error) {
                    console.error(`Erro ao processar série ${serie}:`, error.message);
                  }
                  
                  // Aguardar um tempo entre itens para evitar sobrecarga
                  await delay(1000);
                }
                
                console.log(`Processamento alternativo via JS concluído! Total: ${totalItensProcessados} itens`);
                break; // Sai do loop principal
              } else {
                console.log('Campo de série não encontrado via JavaScript.');
              }
            } catch (error) {
              console.error('Erro ao tentar encontrar o campo via JavaScript:', error.message);
            }
            
            console.log('Tentando identificar a estrutura da página...');
            
            // Capturar e imprimir a lista de inputs disponíveis na tela para diagnóstico
            const inputs = await page.evaluate(() => {
              const inputElements = Array.from(document.querySelectorAll('input'));
              return inputElements.map(input => ({
                type: input.type,
                placeholder: input.placeholder,
                id: input.id,
                name: input.name,
                className: input.className
              }));
            });
            
            console.log('Inputs encontrados na página:', JSON.stringify(inputs, null, 2));
            
            // Tirar screenshot para diagnóstico
            await page.screenshot({ path: 'diagnose_screen.png' });
            console.log('Screenshot salvo como diagnose_screen.png');
            
            // Capturar o HTML da página atual para análise de debug
            const html = await page.content();
            console.log('HTML da página atual (trecho):', html.slice(0, 1000) + '...');
            
            // Tentar uma abordagem alternativa: usar coordenadas conhecidas para clicar
            console.log('Tentando navegar usando coordenadas...');
            try {
              // Esperando um curto período para a interface render completamente
              await delay(2000);
              
              // Tenta clicar em potencial posição do campo de série (ajustar coordenadas conforme necessário)
              await page.mouse.click(500, 400);
              await delay(1000);
              
              // Tentar digitar a primeira série diretamente
              if (series.length > 0) {
                await page.keyboard.type(series[0]);
                await delay(500);
                await page.keyboard.press('Tab');
                await delay(300);
                await page.keyboard.press('Enter');
                
                // Iniciar o processamento mesmo sem identificar o campo perfeitamente
                console.log('Usando método alternativo para processamento de séries');
                
                for (let i = 1; i < series.length; i++) {
                  if (!isAutomationRunning()) {
                    console.log('Automação cancelada pelo usuário!');
                    throw new Error('Automação cancelada pelo usuário!');
                  }
                  
                  const serie = series[i];
                  console.log(`Processando série ${i+1}/${series.length}: ${serie}`);
                  
                  try {
                    // Selecionar todo o texto (assumindo que já estamos no campo)
                    await page.keyboard.down('Shift');
                    for (let i = 0; i < 30; i++) {
                      await page.keyboard.press('ArrowLeft');
                    }
                    await page.keyboard.up('Shift');
                    await page.keyboard.press('Backspace');
                    
                    await page.keyboard.type(serie);
                    await delay(500);
                    await page.keyboard.press('Tab');
                    await delay(300);
                    await page.keyboard.press('Enter');
                    await delay(1000);
                    
                    console.log(`Série ${serie} processada.`);
                    totalItensProcessados++;
                  } catch (error) {
                    console.error(`Erro ao processar série ${serie}:`, error.message);
                  }
                  
                  await delay(1000);
                }
                
                console.log(`Processamento alternativo concluído! Total: ${totalItensProcessados} itens`);
                break;
              }
            } catch (error) {
              console.error('Falha no método alternativo:', error.message);
            }
            
            throw new Error('Não foi possível encontrar o campo de entrada para número de série');
          }
          
          // Processar cada série do CSV
          for (let i = 0; i < series.length; i++) {
            // Verificar se a automação deve continuar
            if (!isAutomationRunning()) {
              console.log('Automação cancelada pelo usuário!');
              throw new Error('Automação cancelada pelo usuário!');
            }
            
            const serie = series[i];
            console.log(`Processando série ${i+1}/${series.length}: ${serie}`);
            
            try {
              // Inserir o número de série
              await page.focus(serieInput);
              
              // Método alternativo para limpar o campo - não usar Control+a que causa erro
              // 1º método: Clicar triplo para selecionar todo o texto
              await page.click(serieInput, { clickCount: 3 });
              await delay(100);
              await page.keyboard.press('Backspace');
              
              // Alternativa: Enviar uma sequência de backspaces para garantir que o campo está vazio
              for (let i = 0; i < 30; i++) {
                await page.keyboard.press('Backspace');
              }
              
              // Digitar a nova série
              await page.keyboard.type(serie);
              await delay(500);
              
              // Pressionar tab e depois enter para confirmar
              await page.keyboard.press('Tab');
              await delay(300);
              await page.keyboard.press('Enter');
              await delay(1000);
              
              // Verificar se houve erro na inserção (mensagem de erro)
              const errorMessage = await page.evaluate(() => {
                const errorElement = document.querySelector('.ant-message-error');
                return errorElement ? errorElement.textContent : null;
              });
              
              if (errorMessage) {
                console.error(`Erro ao inserir série ${serie}: ${errorMessage}`);
                // Tentar novamente com o próximo item, não interrompe o processo
              } else {
                console.log(`Série ${serie} inserida com sucesso!`);
                totalItensProcessados++;
              }
            } catch (error) {
              console.error(`Erro ao processar série ${serie}:`, error.message);
              // Continuar com o próximo item, não interrompe o processo
            }
            
            // Aguardar um tempo entre itens para evitar sobrecarga
            await delay(1000);
          }
          
          console.log(`Processamento CSV concluído! Total de itens processados: ${totalItensProcessados}`);
          break; // Sai do loop principal
          
        } catch (error) {
          console.error('Erro ao processar séries do CSV:', error.message);
          throw error;
        }
      } else {
        // Lógica original para cadastro via Google Planilhas
        // Processar os lotes com base na quantidade de lotes
        while (loteAtual <= quantidadeLotes) {
          const nomeAba = loteAtual < 10 ? `0${loteAtual}` : `${loteAtual}`;
          console.log(`Verificando lote atual: ${nomeAba}`);

          // Obter dados da planilha para o lote atual
          const dadosPlanilha = await obterDadosPlanilha(nomeAba);
          if (dadosPlanilha.length === 0) {
            console.log(`Sem dados para o lote ${nomeAba}. Pulando para o próximo...`);
            loteAtual++;
            continue;
          }

          // Filtrar apenas itens não lançados
          const itensNaoLancados = dadosPlanilha.filter((item) => {
            if (item.status === 'ITEM LANÇADO NO REVAN') {
              console.log(`Item "${item.serie}" já lançado. Ignorando...`);
              return false;
            }
            console.log(`Item "${item.serie}" não lançado. Adicionando à fila de processamento.`);
            return true;
          });

          if (itensNaoLancados.length === 0) {
            console.log(`Todos os itens do lote ${nomeAba} já foram lançados. Pulando para o próximo...`);
            loteAtual++;
            continue;
          }

          // Calcula a quantidade real de itens para o lote atual
          const itensReaisPorLote = Math.min(itensPorLote, itensNaoLancados.length);
          console.log(`Processando lote ${nomeAba} com ${itensReaisPorLote} itens.`);

          // Processo de clique nas coordenadas
          await page.mouse.click(281, 375, { button: 'left' });
          console.log('Clique nas coordenadas X-281 e Y-375 realizado com sucesso!');
          await delay(800);
          await page.keyboard.press('ArrowDown');
          await delay(500);
          await page.keyboard.press('Enter');
          await delay(1000);
          await page.mouse.click(970, 375, { button: 'left' });
          await delay(1000);
          await page.keyboard.type(codigoItem);
          await delay(10000); // Tempo maior para seleção do item
          await page.keyboard.press('ArrowDown');
          await delay(500);
          await page.keyboard.press('Enter');
          await delay(1000);

          // Preencher quantidade
          console.log(`Preenchendo quantidade: ${itensReaisPorLote}`);
          await page.waitForSelector('input[placeholder="Quantidade"]');
          await page.click('input[placeholder="Quantidade"]');
          await page.keyboard.type(itensReaisPorLote.toString());
          await delay(1000);

          // Preencher valor unitário
          console.log(`Preenchendo valor unitário: ${valorUnitario}`);
          await page.waitForSelector('input[placeholder="00.00"]');
          await page.click('input[placeholder="00.00"]');
          await page.keyboard.type(valorUnitario.toString());
          await page.keyboard.press('Tab');
          await delay(1000);

          // Preencher IPI (se fornecido)
          if (ipi && ipi !== '0.00') {
            console.log(`Preenchendo IPI: ${ipi}`);
            await page.keyboard.type(ipi.toString()); // Preenche o IPI diretamente
            await delay(1000);
          }

          // Criar lote
          console.log('Criando lote...');
          await page.click('span.center.ng-star-inserted button.ant-btn.ant-btn-primary');
          await delay(1000);

          // Preencher número do lote
          const numeroLote = `${numeroNF}${nomeAba}`;
          console.log(`Preenchendo número do lote: ${numeroLote}`);
          await page.waitForSelector('input[placeholder="N° do Lote"]');
          await page.focus('input[placeholder="N° do Lote"]');
          await page.keyboard.type(numeroLote);
          await delay(500);

          // Adicionar lote
          console.log('Adicionando lote...');
          await page.click('button.ant-btn.ng-star-inserted.ant-btn-primary.ant-btn-round.ant-btn-icon-only');
          await delay(1000);

          let itensProcessadosNoLote = 0;

          // Processar itens do lote
          for (const { serie, mac } of itensNaoLancados.slice(0, itensReaisPorLote)) {
            try {
              console.log(`Processando item com série "${serie}" e MAC "${mac}"...`);

              // Preencher número de série
              await page.waitForSelector('input[placeholder="Número de série"]');
              await page.focus('input[placeholder="Número de série"]');
              await page.keyboard.type(serie);

              // Preencher MAC
              await page.waitForSelector('input[placeholder="00:00:00:00:00:00"]');
              await page.focus('input[placeholder="00:00:00:00:00:00"]');
              await page.keyboard.type(mac);
              await delay(500);
              await page.keyboard.press('Tab');
              await page.keyboard.press('Enter');
              await delay(500);

              // Marcar linha como lançada
              const resultadoMarcacao = await marcarLinhaComoLancada(nomeAba, serie);
              if (resultadoMarcacao) {
                itensProcessadosNoLote++;
                totalItensProcessados++;
                console.log(`Item com série "${serie}" processado com sucesso.`);
              } else {
                console.error(`Falha ao marcar a série "${serie}" na aba "${nomeAba}". Continuando...`);
              }
            } catch (error) {
              console.error(`Erro ao processar item "${serie}" na aba "${nomeAba}":`, error.message);
              continue; // Continua para o próximo item
            }
          }

          // Validação final após o processamento do lote
          const dadosPlanilhaFinal = await obterDadosPlanilha(nomeAba);
          const itensNaoLancadosFinal = dadosPlanilhaFinal.filter((item) => item.status !== 'ITEM LANÇADO NO REVAN');

          if (itensNaoLancadosFinal.length === 0) {
            console.log(`Todos os itens do lote ${nomeAba} foram lançados com sucesso.`);
          } else {
            console.error(
              `Erro: Ainda há ${itensNaoLancadosFinal.length} itens não lançados no lote ${nomeAba}.`
            );
            throw new Error(
              `Erro ao processar o lote ${nomeAba}. Alguns itens não foram lançados.`
            );
          }

          // Incrementa o contador de lotes para processar o próximo
          loteAtual++;
        }
      }

      console.log('Automação concluída com sucesso!');
      return { success: true, totalItensProcessados };
    } catch (error) {
      console.error('Erro na automação:', error.message);
      throw error;
    }
  }
}

// Função para atualizar o status global
async function atualizarStatusGlobal(status) {
  try {
    console.log(`Atualizando status global para "${status}" no Web App...`);
    const response = await axios.post(SHEET_URL, {
      action: 'update_status_global', // Ação específica para atualizar o status global
      status: status,                // Novo status global
    });
    if (response.data.includes('sucesso')) {
      console.log(`Status global atualizado com sucesso para "${status}"!`);
      return true;
    } else {
      console.error(`Erro ao atualizar status global: Resposta inesperada.`);
      return false;
    }
  } catch (error) {
    console.error(`Erro ao atualizar status global:`, error.message);
    return false;
  }
}

// Função para finalizar a automação
async function finalizarAutomacao() {
  try {
    console.log('Automação concluída!');
    await atualizarStatusGlobal("ENTRADA REALIZADA COM SUCESSO"); // Atualiza o status global
    return { success: true };
  } catch (error) {
    console.error('Erro ao finalizar automação:', error.message);
    throw error; // Propaga o erro, se necessário
  }
}

// Função de reinicialização automática
async function reiniciarProcesso(page, codigoNF) {
  try {
    console.log('Reiniciando o processo do início...');
    await page.goto('https://revan-estoque.brisanet.net.br/#/estoque/notas_fiscais/nf/liste', { waitUntil: 'networkidle0' });

    // Limpar filtros
    console.log('Limpando filtros...');
    await page.waitForSelector('button.space-between.ant-btn.ant-btn-default', { timeout: 5000 });
    await page.click('button.space-between.ant-btn.ant-btn-default');
    await delay(500);

    // Inserir código da NF
    console.log(`Inserindo código da NF: ${codigoNF}`);
    await page.waitForSelector('input.ant-input-number-input', { timeout: 5000 });
    await page.focus('input.ant-input-number-input');
    await page.keyboard.type(codigoNF.toString());
    await delay(500);

    // Atualizar lista
    console.log('Atualizando lista...');
    const linkCodigoNF = `a[href="#/estoque/notas_fiscais/nf/sobre/${codigoNF}"]`;
    await page.click('button.ant-btn.filter-button-3.ant-btn-default i.anticon-sync');
    await page.waitForSelector(linkCodigoNF, { timeout: 5000 });
    await page.click(linkCodigoNF);
    await delay(500);

    // Listar itens
    console.log('Listando itens...');
    await page.click('i.anticon.anticon-ordered-list');
    await page.waitForSelector('span.ant-select-selection__clear i.anticon-close-circle', { timeout: 5000 });
    await page.click('span.ant-select-selection__clear i.anticon-close-circle');
    await delay(3000);
    console.log('Processo reiniciado com sucesso.');
  } catch (error) {
    console.error('Erro ao reiniciar o processo:', error.message);
    throw error; // Propaga o erro
  }
}

module.exports = iniciarAutomacao;