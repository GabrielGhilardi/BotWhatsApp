// Bot de WhatsApp Simples
// Usando a biblioteca Baileys (https://github.com/WhiskeySockets/Baileys)

const { default: makeWASocket, DisconnectReason, useMultiFileAuthState } = require('@whiskeysockets/baileys');
const { Boom } = require('@hapi/boom');
const fs = require('fs');
const path = require('path');
const qrcode = require('qrcode-terminal');

// Pasta para armazenar dados de autenticação
const AUTH_FOLDER = './auth_info';

// Certifique-se de que a pasta de autenticação existe
if (!fs.existsSync(AUTH_FOLDER)) {
    fs.mkdirSync(AUTH_FOLDER, { recursive: true });
}

// Função para iniciar o bot
async function startBot() {
    console.log('🚀 Iniciando o bot...');
    
    try {
        // Carrega dados de autenticação
        console.log('📁 Carregando dados de autenticação...');
        const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
        
        // Cria uma conexão com WhatsApp (sem a opção printQRInTerminal)
        console.log('🔗 Criando conexão com WhatsApp...');
        const sock = makeWASocket({
            auth: state,
            defaultQueryTimeoutMs: undefined,
            logger: console // Adiciona logging detalhado
        });
        
        // Evento para salvar credenciais quando necessário
        sock.ev.on('creds.update', saveCreds);
        
        // Gerencia eventos de conexão
        sock.ev.on('connection.update', (update) => {
            console.log('🔄 Evento de conexão recebido:', update);
            const { connection, lastDisconnect, qr } = update;
            
            // Se recebeu um código QR, exibe-o no terminal
            if (qr) {
                console.log('📱 QR Code recebido! Escaneie com seu WhatsApp:');
                console.log('⚡ Vá em: WhatsApp > Configurações > Aparelhos conectados > Conectar um aparelho');
                qrcode.generate(qr, { small: true });
            }
            
            if (connection === 'close') {
                const shouldReconnect = (lastDisconnect?.error instanceof Boom && 
                    lastDisconnect.error.output.statusCode !== DisconnectReason.loggedOut);
                
                console.log('❌ Conexão fechada devido a:', lastDisconnect?.error);
                console.log('🔄 Deve reconectar:', shouldReconnect);
                
                if (shouldReconnect) {
                    console.log('⏳ Aguardando 10 segundos antes de reconectar...');
                    setTimeout(() => {
                        startBot();
                    }, 10000); // Aguarda 10 segundos antes de reconectar
                }
            } else if (connection === 'open') {
                console.log('✅ Conexão estabelecida com sucesso!');
            } else if (connection === 'connecting') {
                console.log('🔄 Conectando...');
            } else {
                console.log('📊 Status da conexão:', connection);
            }
        });
    
    // ID do grupo específico onde o bot deve responder
    // Formato: "1234567890-1234567890@g.us"
    const TARGET_GROUP_ID = 'COLOQUE_ID_DO_GRUPO_AQUI@g.us';
    
    // Manipula mensagens recebidas
    sock.ev.on('messages.upsert', async ({ messages }) => {
        // Para cada mensagem recebida
        for (const message of messages) {
            // Ignora mensagens enviadas pelo próprio bot
            if (message.key.fromMe) continue;
            
            // Obtém informações da mensagem
            const chatId = message.key.remoteJid;
            const messageContent = message.message?.conversation || 
                                   message.message?.extendedTextMessage?.text || '';
            
            console.log(`Mensagem recebida de ${chatId}: ${messageContent}`);
            
            // Verifica se a mensagem veio do grupo alvo
            if (chatId === TARGET_GROUP_ID) {
                console.log('Mensagem do grupo alvo, respondendo...');
                // Responde "Olá" apenas para mensagens do grupo específico
                await sock.sendMessage(chatId, { text: 'Olá' });
            } else {
                console.log('Mensagem não é do grupo alvo, ignorando.');
            }
        }
    });
    } catch (error) {
        console.error('❌ Erro ao iniciar o bot:', error);
        console.log('⏳ Tentando novamente em 15 segundos...');
        setTimeout(() => {
            startBot();
        }, 15000);
    }
}

// Inicia o bot
console.log('🤖 Bot de WhatsApp iniciando...');
startBot().catch(err => {
    console.error('❌ Erro crítico ao iniciar o bot:', err);
    console.log('⏳ Tentando novamente em 15 segundos...');
    setTimeout(() => {
        startBot();
    }, 15000);
});

