# Sistema de Gestão de Ordens de Venda (`ovgs-platform-suzano`)

![CI | Code Analysis](https://github.com/lwglg/ovgs-platform-suzano/actions/workflows/ci.yml/badge.svg)

Plataforma de software que fornece uma interface para o gerenciamento de ordens de vendas, em todo o seu ciclo de vida. Parte prática da avaliação técnica para a posição de Engenheiro de Software Sênior na [Suzano](https://www.suzano.com.br/).

## Conteúdo

<!-- TOC -->

- [Sistema de Gestão de Ordens de Venda ovgs-platform-suzano](#sistema-de-gest%C3%A3o-de-ordens-de-venda-ovgs-platform-suzano)
    - [Conteúdo](#conte%C3%BAdo)
    - [Preliminares](#preliminares)
        - [Construção do ambiente](#constru%C3%A7%C3%A3o-do-ambiente)
        - [Teste do ambiente quick smoke test](#teste-do-ambiente-quick-smoke-test)
    - [O projeto](#o-projeto)
        - [Topologia](#topologia)
        - [Ambientes](#ambientes)
            - [Desenvolvimento](#desenvolvimento)
            - [Produção](#produ%C3%A7%C3%A3o)
    - [Manipulação do projeto](#manipula%C3%A7%C3%A3o-do-projeto)
        - [Startup](#startup)
            - [Desenvolvimento](#desenvolvimento)
        - [Shutdown](#shutdown)
    - [O que deseja fazer?](#o-que-deseja-fazer)

<!-- /TOC -->

## Preliminares

Esse projeto foi desenvolvido utilizando as seguintes ferramentas:


- **Node.js**, versão 24.12.0 ou superior; 
  - **Node Version Manager (`nvm`)**: v11.17.0 ou superior. Utilizado para instalar o Node.js localmente. Instruções para a instalação do gerenciador encontram-se [aqui](https://github.com/nvm-sh/nvm#installing-and-updating).
    - **Instalação em Windows no NVM e do Node (_no root privileges_)**: Esste [artigo](https://dev.to/cezarmezzalira/instalando-o-nvm-sem-privilegios-administrativos-no-windows-1011-23k7) possui um passo-a-passo intuitivo caso o desenvolvedor não tenha privilégios de administrador para instalar o Node.js no Windows;
    - [**Node Package Manager (`pnpm`)**](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm): Consome os arquivos [`backend/package.json`](./backend/package.json) para instalar as dependências e manter o histórico de versionamento das mesmas.    
- [**Docker Engine**](https://docs.docker.com/engine/install/ubuntu/): v29.5.3 (build d1c06ef) ou superior:
    - [Comando `docker` sem ser `sudo`](https://docs.docker.com/engine/install/linux-postinstall/). Opcional;
- [**Docker Compose**](https://docs.docker.com/compose/install/linux/): v5.1.4 ou superior;
- [**GNU Make**](https://www.gnu.org/software/make/): v4.3 ou superior.


### Construção do ambiente

Com o `nvm` devidamente instalado e configurado, deverão ser instalada a versão do Node.js adequada e as dependências de projeto do backend. Com efeito, na pasta `backend`, executar:

- Instalando a versão específica do Node.js e verificando a versão:
```bash
nvm install 24.12.0
```

- Atualizando (para o terminal em questão) a versão do NPM:
```bash
npm i -g npm@11.17.0
```

- Instalando dependências do diretório `backend` e de seus respectivos workspaces:
```bash
npm install --workspaces   # Deps de api-gateway, shared e services
```

### Teste do ambiente (_quick smoke test_)

Com as dependências de projeto instaladas, o que pode ser feito para de fato checar se tudo está em ordem, a nível de node é executar os testes unitários () e de integração

- Testes unitários (serviço `orders`):

```bash
cd services/orders && npx jest
```

- Teste de integração (serviço `api-gateway`):
```bash
cd ../api-gateway && npx jest --testPathPattern=integration
```

## O projeto

### Topologia

Em experiências profissionais pregressas, nas quais o ecossistema do Docker havia sido implantado, desenvolvi e ao longo do tempo aperfeiçoei uma infrestrutura de de declarações de imagens, manifestos de serviços e o encadeamento lógico dos scripts que consomem esses recursos. Utiliza simplesmente a estrutura que o próprio `make` proporciona para convergir comandos que executam tarefas que manipulam a base de código (e.g. `build`, `clear`), com a diferença de que a estrutura do Docker Compose foi encaixada na mesma.

Para este projeto em particular, adaptei esse esquema da seguinte forma:


```bash
./infra
├── docker
│   ├── develop                     # Infra do ambiente de desenvolvimento (similar para produção)
│   │   ├── backend                 # Sistema distribuído que compoe o backend (event-driven)
│   │   ├── msgbroker               # Serviço BATS JetStream
│   │   ├── database                # Serviço PostgreSQl
│   │   └── docker-compose.yml      # Declaração dos serviços em manifesto YAML
│   └── production                  # Estrutura similar para produção)
│       └── ...
├── resources                       # Recursos estáticos associados à documentação do projeto e correlatos
├── backend                         # Implementação do backend propriamente dita
│   ├── api-gateway                 # Aplicação NestJS, gateway de API RESTful
│   ├── services                    # Microserviços NestJS
│   │   ├── audit                   # Auditoria
│   │   ├── customers               # Clientes
│   │   ├── items                   # Tipos de transporte
│   │   ├── orders                  # Ordens de venda
│   │   └── transportation          # Tipos de transporte
│   └── shared                      # Código-fonte comum aos outros serviços
├── scripts                         # Pasta com scripts que facilitam a automação do projeto
├── Makefile                        # Agrega os comandos 'make' que facilitam a manipulação do Docker Compose e dos scripts na pasta supracitada
└── README.md                       # Raíz da documentação
```


Através do `make`, via scripts de automação do Docker Compose implementados em um [Makefile](./Makefile), na raíz do projeto. Para conferir a documentação de cada script, basta executar no terminal

```bash
make                                        # Sem nenhum comando, executa o fallback 'help'
make help                                   # Explicitamente, mostra a documentação
```

### Ambientes

#### Desenvolvimento

O ambiente de desenvolvimento, construído nesse repositório, foi pensado de forma a simular a integração entre os potenciais serviços distribuídos que podem compôr a platorma de software. O diagrama abaixo ilustra como se dá esta integração.

- Manifesto dos serviços para este ambiente: [`./infra/docker/develop/docker-compose.yml`](./infra/docker/develop/docker-compose.yml)

Abaixo uma representação diagramática dessa estrutura.

<details>
<summary><big>Mostrar diagrama da topologia</big></summary>

![Topologia do projeto - DEV](./resources/docs/images/docker-topology-develop.png)

</details>


> [!NOTE]
>
> Esse diagrama foi gerado com o [`docker-compose-viz`](https://github.com/pmsipilot/docker-compose-viz), que é um gerador de grafos direcionados, que recebe como entrada o manifesto YML do Docker Compose para os serviços em questão. Para gerar ou atualizar o diagrama acima, basta executar:
> 
> ```bash
> make topology
> ```

Segue abaixo uma listagem das assinaturas de URL, para as diferentes redes:

<table>
    <thead>
        <tr>
            <th>Serviço</th>
            <th>descrição</th>
            <th>Protocolos</th>
            <th>URL externa</th>
            <th>URL interna</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>database</td>
            <td>Servidor de banco de dados relacional, em PostgreSQL</td>
            <td>TCP</td>
            <td>tcp://localhost:5000</td>
            <td>tcp://database:5000</td>
        </tr>
        <tr>
            <td>msgbroker</td>
            <td>Serviço de negociação de mensagens de eventos (message bus/broker), usando NATS Jetstream</td>
            <td>TCP,HTTP</td>
            <td>
              - tcp://localhost:4222 (para envio de mensagens) <br/>
              - http://localhost:6222 (roteamento de cluster) <br/>
              - http://localhost:8222 (monitoramento HTTP via API RESTful) <br/>
            </td>
            <td>
              - tcp://msgbroker:4222 <br/>
              - http://msgbroker:6222 <br/>
              - http://msgbroker:8222 <br/>
            </td>
        </tr>
        <tr>
            <td>api-gateway</td>
            <td>Aplicação NestJS, que fornece a API RESTful para comunuicação com clientes</td>
            <td>TCP,HTTP</td>
            <td>http://localhost:3000</td>
            <td>http://api-gateway:3000</td>
        </tr>
        <tr>
            <td>audit-service</td>
            <td>Microsserviço NestJS, que captura e processa eventos de auditoria</td>
            <td>TCP,HTTP</td>
            <td>N/A (interna à rede Docker)</td>
            <td>N/A (interna à rede Docker)</td>
        </tr>
        <tr>
            <td>consumers-service</td>
            <td>Microsserviço NestJS, que gerencia dados de clientes que criam ordens de venda</td>
            <td>TCP,HTTP</td>
            <td>N/A (interna à rede Docker)</td>
            <td>N/A (interna à rede Docker)</td>
        </tr>
        <tr>
            <td>transportation-service</td>
            <td>Microsserviço NestJS, que gerencia dados de tipos de transporte</td>
            <td>TCP,HTTP</td>
            <td>N/A (interna à rede Docker)</td>
            <td>N/A (interna à rede Docker)</td>
        </tr>
        <tr>
            <td>items-service</td>
            <td>Microsserviço NestJS, que gerencia dados de itens para ordens de venda</td>
            <td>TCP,HTTP</td>
            <td>N/A (interna à rede Docker)</td>
            <td>N/A (interna à rede Docker)</td>
        </tr>
        <tr>
            <td>orders-service</td>
            <td>Microsserviço NestJS central, que gerencia o ciclo de vida de uma ordem de venda</td>
            <td>TCP,HTTP</td>
            <td>N/A (interna à rede Docker)</td>
            <td>N/A (interna à rede Docker)</td>
        </tr>
    </tbody>
</table>

> [!IMPORTANT]
> - Concernindo as URLs supracitadas, as **externas** são classificadas assim pois são **externas à rede do Docker**, e.g. quando o gateway de API e os serviços interfaceados por ele estão sendo rodados localmente na máquina.
> - Similarmente, uma URL é dita **interna** pois é **interna à rede do Docker**, e.g. quando tanto os microsserviços quando os serviços de apoio (PostgreSQL e NATS) estão rodando em seus conteineres, um se comunicando com o outro via TCP/IP.

#### Produção

Trabalho em progresso. Para todos os efeitos, possui uma estrutura de declarações de imagens e serviços similar à do ambiente de desenvolvido, com a diferença de que a estrutura de cada `Dockerfile` é otimizada para um cenario de produção, i.e. alta demanda, requerendo alto desempenho.


## Manipulação do projeto

### Startup

Na raíz do projeto, execute os seguintes comandos:

#### Desenvolvimento

```bash
$ make build env=dev                # Realiza o build das imagens de todos os serviços, em ./infra/docker/develop/[nome-do-serviço]/Dockerfile
$ make start env=dev c=database     # Inicia o banco de dados PostgreSQL, em modo detached (sem logs)  
$ make start env=dev c=msgbroker    # Inicia o message broker NATS, em modo detached (sem logs)
$ make start env=dev c=api-gateway  # Inicia o gateway de API, assim como todos os outros microsserviços
```

> [!IMPORTANT]
> Para se certificar de que os conteineres foram de fato devidamente iniciados e na escuta das portas corretas, basta executar o comando `make ps env=[dev | prod]`.
> Para ver os logs de um conteiner específico, execute `make logs env=[dev | prod] c=[nome-do-serviço]`.

### Shutdown

Similarmente, para ambos os ambientes, de modo a encerrar a execução de todos os contêineres, basta rodar:

```bash
make stop env=[dev | prod]          # Interrompe todos os contêineres para um ambiente
make clean env=[dev | prod]         # Opcional. Remove os contêineres e a network associadas aos serviços do ambiente
```

---

## O que deseja fazer?

- [Voltar para o topo](#conteúdo)
- [Visão de arquitetura](./resources/docs/md/architecture-specs.md)
- [Referência rápida da API](./resources/docs/md/api-quick-reference.specs.md)
- [[SPIKE] Estado de uma ordem de venda](./resources/docs/md/alternative-fsms-specs.md)
