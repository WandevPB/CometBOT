import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { z } from 'zod';
import { toast } from 'sonner';
import axios from 'axios';
import { Input } from './ui/input';
import { Button } from './ui/button';
import { Card } from './ui/card';
import { 
  Dialog, 
  DialogContent, 
  DialogDescription, 
  DialogHeader, 
  DialogTitle, 
  DialogFooter 
} from "./ui/dialog";
import { Alert, AlertDescription } from "./ui/alert";
import { RocketIcon, Loader2Icon, UploadIcon } from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./ui/select";

const formSchema = z.object({
  codigoNF: z.string().min(1, { message: 'Código NF é obrigatório' }),
  numeroNF: z.string().min(1, { message: 'Número NF é obrigatório' }),
  codigoItem: z.string().min(1, { message: 'Código do Item é obrigatório' }),
  valorUnitario: z.string().min(1, { message: 'Valor Unitário é obrigatório' }),
  ipi: z.string().optional(),
  quantidadeLotes: z.string().min(1, { message: 'Quantidade de Lotes é obrigatória' }),
  itensPorLote: z.string().min(1, { message: 'Itens por Lote é obrigatório' }),
  tipoCadastro: z.string().min(1, { message: 'Tipo de cadastro é obrigatório' }),
});

const EntradaForm: React.FC = () => {
  const [loading, setLoading] = useState(false);
  const [formState, setFormState] = useState({
    codigoNF: '',
    numeroNF: '',
    codigoItem: '',
    valorUnitario: '',
    ipi: '',
    quantidadeLotes: '', // Iniciar vazio para cadastro com planilhas (valor padrão)
    itensPorLote: '',
    tipoCadastro: 'planilhas', // Valor padrão: cadastro com Google Planilhas
  });
  
  const [status, setStatus] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isAutomacaoIniciada, setIsAutomacaoIniciada] = useState(false);
  const [loginDialogOpen, setLoginDialogOpen] = useState(false);
  const [successDialogOpen, setSuccessDialogOpen] = useState(false);
  const [buttonColor, setButtonColor] = useState('#FF6400');
  const [executionTime, setExecutionTime] = useState('');
  const [totalItensProcessados, setTotalItensProcessados] = useState(0);
  const [csvFile, setCsvFile] = useState<File | null>(null);
  const [seriesFromCsv, setSeriesFromCsv] = useState<string[]>([]);
  
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    
    // Validação para campos numéricos
    if (['quantidadeLotes', 'itensPorLote'].includes(name)) {
      if (!/^\d*$/.test(value)) return; // Permite apenas números
    }
    
    setFormState(prev => ({ ...prev, [name]: value }));
  };
  
  const handleTipoCadastroChange = (value: string) => {
    setFormState(prev => ({ 
      ...prev, 
      tipoCadastro: value,
      // Quando mudar para CSV, definir quantidadeLotes como 1
      // Quando mudar para planilhas e o valor atual for 1 (padrão do CSV), deixar vazio para obrigar o usuário a escolher
      quantidadeLotes: value === 'csv' 
        ? '1' 
        : (prev.quantidadeLotes === '1' && prev.tipoCadastro === 'csv' ? '' : prev.quantidadeLotes)
    }));
    
    // Resetar o arquivo CSV e as séries quando mudar o tipo de cadastro
    if (value === 'planilhas') {
      setCsvFile(null);
      setSeriesFromCsv([]);
    }
  };
  
  const handleCsvFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      setCsvFile(file);
      
      // Ler o conteúdo do CSV
      const reader = new FileReader();
      reader.onload = (event) => {
        if (event.target && typeof event.target.result === 'string') {
          // Dividir o conteúdo por linhas e filtrar linhas vazias
          const series = event.target.result
            .split('\n')
            .map(line => line.trim())
            .filter(line => line.length > 0);
          
          setSeriesFromCsv(series);
          
          // Atualizar automaticamente o campo de itens por lote com a contagem de séries
          setFormState(prev => ({ 
            ...prev, 
            itensPorLote: series.length.toString()
          }));
          
          toast.success(`Arquivo CSV carregado com ${series.length} séries.`);
        }
      };
      reader.readAsText(file);
    }
  };
  
  const handleLogin = async () => {
    try {
      const response = await axios.post('http://localhost:3000/login');
      if (response.data.success) {
        window.open('https://revan-estoque.brisanet.net.br/#/estoque/home', '_blank');
        setLoginDialogOpen(true);
        setButtonColor('#FF5722');
      } else {
        setErrorMessage(response.data.message || 'Erro ao iniciar o login.');
        toast.error(response.data.message || 'Erro ao iniciar o login.');
      }
    } catch (error) {
      setErrorMessage('Erro ao iniciar o login.');
      toast.error('Erro ao iniciar o login.');
      console.error('Erro detalhado:', error);
    }
  };
  
  const handleLoginDialogClose = () => {
    setIsLoggedIn(true);
    setLoginDialogOpen(false);
    toast.success('Login realizado com sucesso!');
  };
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!isLoggedIn) {
      toast.error('Por favor, faça o login primeiro!');
      return;
    }
    
    try {
      // Verificar campos obrigatórios com base no tipo de cadastro
      const requiredFields = ['codigoNF', 'numeroNF', 'codigoItem', 'valorUnitario', 'itensPorLote'];
      
      // Para o cadastro via planilhas, quantidadeLotes é obrigatório 
      // Para o cadastro via CSV, o campo já está preenchido automaticamente com '1'
      if (formState.tipoCadastro === 'planilhas') {
        requiredFields.push('quantidadeLotes');
      }
      
      for (const field of requiredFields) {
        if (!formState[field as keyof typeof formState]) {
          toast.error(`Por favor, preencha o campo ${field}.`);
          return;
        }
      }
      
      // Validar com o zod schema
      const result = formSchema.parse(formState);
      
      // Se o tipo de cadastro for CSV, verificar se um arquivo foi carregado
      if (formState.tipoCadastro === 'csv' && !csvFile) {
        toast.error('Por favor, carregue um arquivo CSV com as séries.');
        return;
      }
      
      setStatus('processing');
      setErrorMessage('');
      setIsAutomacaoIniciada(true);
      setLoading(true);
      
      // Preparar o FormData para enviar o arquivo CSV junto com os outros dados
      const formData = new FormData();
      formData.append('codigoNF', result.codigoNF);
      formData.append('numeroNF', result.numeroNF);
      formData.append('codigoItem', result.codigoItem);
      formData.append('valorUnitario', result.valorUnitario);
      formData.append('ipi', result.ipi || '0');
      formData.append('quantidadeLotes', result.quantidadeLotes);
      formData.append('itensPorLote', result.itensPorLote);
      formData.append('tipoCadastro', result.tipoCadastro);
      
      // Adicionar o arquivo CSV se o tipo de cadastro for csv
      if (result.tipoCadastro === 'csv' && csvFile) {
        formData.append('csvFile', csvFile);
      }
      
      // Enviar os dados para o endpoint adequado com base no tipo de cadastro
      const response = await axios.post(
        'http://localhost:3000/iniciar-automacao', 
        formState.tipoCadastro === 'csv' 
          ? { 
              ...result, 
              series: seriesFromCsv, 
              tipoCadastro: 'csv' 
            } 
          : {
              ...result,
              valorUnitario: result.valorUnitario,
              ipi: result.ipi || '0',
              quantidadeLotes: result.quantidadeLotes,
              itensPorLote: result.itensPorLote,
              tipoCadastro: 'planilhas' 
            }
      );
      
      // Verificar se a resposta do servidor foi bem-sucedida
      if (response.data.status === 'success') {
        // Usar os valores retornados do backend
        setExecutionTime(response.data.totalTimeFormatted || '');
        setTotalItensProcessados(response.data.totalItensProcessados || 0);
        setStatus('success');
        setSuccessDialogOpen(true);
      } else {
        toast.error('Falha ao iniciar automação');
        setStatus('error');
      }
    } catch (error) {
      if (error instanceof z.ZodError) {
        error.errors.forEach(err => {
          toast.error(err.message);
        });
      } else if (error instanceof Error) {
        toast.error(error.message || 'Erro ao processar requisição');
        setErrorMessage(error.message || 'Ocorreu um erro ao processar a requisição.');
        setStatus('error');
      } else {
        toast.error('Erro desconhecido ao processar requisição');
        setErrorMessage('Ocorreu um erro desconhecido ao processar a requisição.');
        setStatus('error');
      }
    } finally {
      setLoading(false);
      setIsAutomacaoIniciada(false);
    }
  };
  
  const handleCancel = async () => {
    try {
      setLoading(true);
      const response = await axios.post('http://localhost:3000/cancelar-automacao');
      
      if (response.data.status === 'success') {
        toast.success('Automação cancelada com sucesso!');
      } else {
        toast.error('Falha ao cancelar automação');
      }
      setStatus('error');
      setIsAutomacaoIniciada(false);
    } catch (error) {
      toast.error('Erro ao cancelar automação');
      setErrorMessage('Erro ao cancelar automação. Por favor, tente novamente.');
      console.error('Erro ao cancelar a automação:', error);
    } finally {
      setLoading(false);
    }
  };
  
  const handleSuccessDialogClose = () => {
    setSuccessDialogOpen(false);
    window.location.reload();
  };
  
  const handleFinalizarEntrada = () => {
    setSuccessDialogOpen(false);
    // Fecha a aplicação - enviando sinal para o backend
    axios.post('http://localhost:3000/encerrar-programa')
      .then(() => {
        // Normalmente, o backend encerraria o programa, mas garantimos o fechamento da janela também
        window.close();
      })
      .catch((error) => {
        console.error('Erro ao finalizar programa:', error);
        // Se houver erro, tentamos fechar a janela mesmo assim
        window.close();
      });
  };
  
  const handleNovaEntrada = () => {
    setSuccessDialogOpen(false);
    // Recarrega a página para iniciar nova entrada
    window.location.reload();
  };
  
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };
  
  const itemVariants = {
    hidden: { y: 20, opacity: 0 },
    visible: {
      y: 0,
      opacity: 1
    }
  };

  return (
    <Card className="w-full max-w-5xl glass-card p-6 comet-border rounded-xl overflow-visible no-scroll">
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="space-y-4 overflow-visible"
      >
        <motion.div variants={itemVariants} className="login-tutorial bg-space-lighter p-4 rounded-md border-l-4 border-comet mb-4">
          <h3 className="text-comet text-lg font-semibold mb-2">Instruções de Uso:</h3>
          <p className="text-sm mb-1 text-white">
            1. Clique no botão <strong className="text-comet">Login Revan</strong> para abrir a janela de login.
          </p>
          <p className="text-sm mb-1 text-white">
            2. Realize o login na plataforma e <strong className="text-comet">não feche a janela</strong>. Apenas minimize-a após o login ser concluído.
          </p>
          <p className="text-sm mb-1 text-white">
            3. Escolha o tipo de cadastro (planilhas ou CSV) e preencha os dados necessários.
          </p>
          <p className="text-sm mb-1 text-white">
            4. Se escolher CSV, faça o upload do arquivo com uma série por linha.
          </p>
          <p className="text-sm mb-1 text-white">
            5. Clique no botão <strong className="text-comet">Iniciar Automação</strong> para começar o processo.
          </p>
          <p className="text-sm mb-1 text-white">
            6. Caso ocorra algum erro ou você deseje parar o processo, clique no botão <strong className="text-comet">Cancelar Entrada</strong>.
          </p>
        </motion.div>
        
        <motion.div variants={itemVariants} className="flex justify-center">
          <Button 
            onClick={handleLogin}
            className="bg-comet hover:bg-comet-light text-white neo-button w-full"
            style={{ backgroundColor: isLoggedIn ? '#FF5722' : buttonColor }}
          >
            <RocketIcon className="mr-2" />
            {isLoggedIn ? 'Logado' : 'Login Revan'}
          </Button>
        </motion.div>
        
        <motion.form 
          onSubmit={handleSubmit}
          variants={containerVariants}
          className="space-y-4 mt-4 overflow-visible"
        >
          {/* Seletor de tipo de cadastro */}
          <motion.div variants={itemVariants} className="w-full">
            <label className="block text-sm font-medium text-gray-200 mb-1.5">
              Tipo de Cadastro
            </label>
            <Select 
              value={formState.tipoCadastro} 
              onValueChange={handleTipoCadastroChange}
            >
              <SelectTrigger className="bg-space-lighter border-gray-700 text-white">
                <SelectValue placeholder="Selecione o tipo de cadastro" />
              </SelectTrigger>
              <SelectContent className="bg-space-lighter border-gray-700 text-white">
                <SelectItem value="planilhas">Cadastro de SÉRIE e MAC (Google Planilhas)</SelectItem>
                <SelectItem value="csv">Cadastro apenas de SÉRIE via CSV</SelectItem>
              </SelectContent>
            </Select>
          </motion.div>
          
          {/* Campo de upload de CSV (exibido apenas quando o tipo selecionado for CSV) */}
          {formState.tipoCadastro === 'csv' && (
            <motion.div variants={itemVariants} className="w-full">
              <label className="block text-sm font-medium text-gray-200 mb-1.5">
                Arquivo CSV (1 série por linha)
              </label>
              <div className="flex items-center gap-4">
                <Input
                  type="file"
                  accept=".csv,.txt"
                  onChange={handleCsvFileChange}
                  className="bg-space-lighter border-gray-700 text-white focus:border-comet focus:ring-comet"
                />
                {csvFile && (
                  <div className="flex items-center gap-2 text-sm text-white">
                    <span className="bg-comet px-2 py-1 rounded">
                      {seriesFromCsv.length} séries
                    </span>
                  </div>
                )}
              </div>
            </motion.div>
          )}
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 overflow-visible">
            <motion.div variants={itemVariants}>
              <label className="block text-sm font-medium text-gray-200 mb-1.5">
                Código NF
              </label>
              <Input
                name="codigoNF"
                value={formState.codigoNF}
                onChange={handleChange}
                className="bg-space-lighter border-gray-700 text-white focus:border-comet focus:ring-comet"
                placeholder="Digite o código da NF"
              />
            </motion.div>
            
            <motion.div variants={itemVariants}>
              <label className="block text-sm font-medium text-gray-200 mb-1.5">
                Número NF
              </label>
              <Input
                name="numeroNF"
                value={formState.numeroNF}
                onChange={handleChange}
                className="bg-space-lighter border-gray-700 text-white focus:border-comet focus:ring-comet"
                placeholder="Digite o número da NF"
              />
            </motion.div>
            
            <motion.div variants={itemVariants}>
              <label className="block text-sm font-medium text-gray-200 mb-1.5">
                Código do Item
              </label>
              <Input
                name="codigoItem"
                value={formState.codigoItem}
                onChange={handleChange}
                className="bg-space-lighter border-gray-700 text-white focus:border-comet focus:ring-comet"
                placeholder="Digite o código do item"
              />
            </motion.div>
            
            <motion.div variants={itemVariants}>
              <label className="block text-sm font-medium text-gray-200 mb-1.5">
                Valor Unitário
              </label>
              <Input
                name="valorUnitario"
                value={formState.valorUnitario}
                onChange={handleChange}
                className="bg-space-lighter border-gray-700 text-white focus:border-comet focus:ring-comet"
                placeholder="Digite o valor unitário"
                type="number"
                step="0.01"
              />
            </motion.div>
            
            <motion.div variants={itemVariants}>
              <label className="block text-sm font-medium text-gray-200 mb-1.5">
                IPI (opcional)
              </label>
              <Input
                name="ipi"
                value={formState.ipi}
                onChange={handleChange}
                className="bg-space-lighter border-gray-700 text-white focus:border-comet focus:ring-comet"
                placeholder="Digite o IPI (opcional)"
                type="number"
                step="0.01"
              />
            </motion.div>
            
            <motion.div variants={itemVariants}>
              <label className="block text-sm font-medium text-gray-200 mb-1.5">
                Quantidade de Lotes
              </label>
              <Input
                name="quantidadeLotes"
                value={formState.quantidadeLotes}
                onChange={handleChange}
                className="bg-space-lighter border-gray-700 text-white focus:border-comet focus:ring-comet"
                placeholder="Digite a quantidade de lotes"
                type="number"
                min="1"
                max={formState.tipoCadastro === 'csv' ? "1" : ""}
                disabled={formState.tipoCadastro === 'csv'}  // Desabilitar apenas quando o tipo de cadastro for CSV
                title={formState.tipoCadastro === 'csv' 
                  ? "A quantidade de lotes é fixa em 1 para cadastro via CSV" 
                  : "Digite a quantidade de lotes para cadastro via planilhas"}
              />
            </motion.div>
            
            <motion.div variants={itemVariants} className={formState.tipoCadastro === 'csv' ? 'md:col-span-3' : 'md:col-span-3'}>
              <label className="block text-sm font-medium text-gray-200 mb-1.5">
                Itens por Lote {formState.tipoCadastro === 'csv' && '(preenchido automaticamente)'}
              </label>
              <Input
                name="itensPorLote"
                value={formState.itensPorLote}
                onChange={handleChange}
                className="bg-space-lighter border-gray-700 text-white focus:border-comet focus:ring-comet"
                placeholder="Digite a quantidade de itens por lote"
                type="number"
                min="1"
                max="300"  // Máximo de 300 itens conforme solicitado
                disabled={formState.tipoCadastro === 'csv'}  // Desabilitar quando CSV estiver selecionado
                title={formState.tipoCadastro === 'csv' ? 'Quantidade calculada automaticamente do CSV' : ''}
              />
            </motion.div>
          </div>
          
          <motion.div variants={itemVariants} className="flex items-center gap-4 pt-2">
            <Button
              type="submit"
              className="w-full bg-comet hover:bg-comet-light text-white neo-button"
              disabled={loading || isAutomacaoIniciada}
            >
              {loading ? (
                <>
                  <Loader2Icon className="mr-2 h-4 w-4 animate-spin" />
                  Processando...
                </>
              ) : "Iniciar Automação"}
            </Button>
            <Button
              type="button"
              onClick={handleCancel}
              className="w-full bg-space-lighter hover:bg-space border-comet border text-comet"
              disabled={!isAutomacaoIniciada}
            >
              Cancelar Entrada
            </Button>
          </motion.div>
        </motion.form>
        
        {errorMessage && (
          <Alert variant="destructive" className="bg-red-900/30 border-red-800 text-white">
            <AlertDescription>{errorMessage}</AlertDescription>
          </Alert>
        )}
      </motion.div>
      
      {/* Dialog de login */}
      <Dialog open={loginDialogOpen} onOpenChange={setLoginDialogOpen}>
        <DialogContent className="glass-card border-comet">
          <DialogHeader>
            <DialogTitle className="text-comet">Vamos iniciar. 🚀</DialogTitle>
            <DialogDescription>
              Abrimos uma nova aba para que você faça o login no Revan. 🖥️ Entre com sua conta e deixe a janela aberta, apenas minimizando. 🔐 Após isso, aperte em "Ok". ✅
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={handleLoginDialogClose} className="bg-comet hover:bg-comet-light">
              Ok
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      
      {/* Dialog de sucesso */}
      <Dialog open={successDialogOpen} onOpenChange={setSuccessDialogOpen}>
        <DialogContent className="glass-card border-comet">
          <DialogHeader>
            <DialogTitle className="text-comet">Parabéns! 🎉</DialogTitle>
            <DialogDescription>
              Demos entrada com sucesso em {totalItensProcessados} itens no tempo de {executionTime}.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex flex-col sm:flex-row gap-2 w-full">
            <Button onClick={handleFinalizarEntrada} className="w-full sm:w-1/2 bg-red-600 hover:bg-red-700 text-white">
              Finalizar Entrada
            </Button>
            <Button onClick={handleNovaEntrada} className="w-full sm:w-1/2 bg-comet hover:bg-comet-light text-white">
              Iniciar Nova Entrada
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
};

export default EntradaForm;
