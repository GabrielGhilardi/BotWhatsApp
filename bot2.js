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
    // Carrega dados de autenticação
    const { state, saveCreds } = await useMultiFileAuthState(AUTH_FOLDER);
    
    // Cria uma conexão com WhatsApp (sem a opção printQRInTerminal)
    const sock = makeWASocket({
        auth: state,
        defaultQueryTimeoutMs: undefined
    });
    
    // Evento para salvar credenciais quando necessário
    sock.ev.on('creds.update', saveCreds);
    
    // Gerencia eventos de conexão
    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect, qr } = update;
        
        // Se recebeu um código QR, exibe-o no terminal
        if (qr) {
            console.log('⚡ Escaneie o QR Code abaixo com seu WhatsApp para conectar:');
            qrcode.generate(qr, { small: true });
        }
        
        if (connection === 'close') {
            const shouldReconnect = (lastDisconnect.error instanceof Boom && 
                lastDisconnect.error.output.statusCode !== DisconnectReason.loggedOut);
            
            console.log('Conexão fechada devido a ', lastDisconnect.error, ', reconectando: ', shouldReconnect);
            
            if (shouldReconnect) {
                startBot();
            }
        } else if (connection === 'open') {
            console.log('Conexão estabelecida com sucesso!');
        }
    });
    
    // ID do grupo específico onde o bot deve responder
    // Formato: "1234567890-1234567890@g.us"
    const TARGET_GROUP_ID = '120363400344758624@g.us';
    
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
}

// Inicia o bot
startBot().catch(err => console.log('Erro ao iniciar o bot:', err));



120363400344758624