# Estágio 1: Construir a aplicação
FROM node:20.11.1-alpine

# Definir o diretório de trabalho dentro do contêiner
WORKDIR /usr/suzano/ovgs-plaform/backend

# Copiar arquivos de definição de pacote
COPY package*.json ./

# Instalar dependências
RUN npm install

# Copiar os arquivos de definição de pacote
COPY ./backend/src ./src
COPY ./test ./test
COPY ./.prettierrc ./prettierrc
COPY ./eslint.config.mjs ./eslint.config.mjs
COPY ./nest-cli.json ./nest-cli.json
COPY ./tsconfig.build.json ./tsconfig.build.json 
COPY ./tsconfig.json ./tsconfig.json 

# Expor a porta que a aplicação usa (ajuste conforme necessário)
EXPOSE 5777

# Comando para executar a aplicação
CMD ["npm", "run", "start:dev"]
