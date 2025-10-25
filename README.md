# Cloud Todo (NOT WORKING STATE)

Cloud Todo is a sample full-stack application that demonstrates how to combine a React frontend, an Azure Functions backend, and Azure Table Storage. The project stores simple todo items and shows how to provision and deploy the supporting Azure resources with infrastructure-as-code.

## Architecture

### Frontend
- React + TypeScript single-page application scaffolded with Vite.
- UI components built with Material UI (MUI).
- Communicates with the backend via REST endpoints exposed by Azure Functions.
- Reads the `VITE_FUNCTIONS_BASE_URL` environment variable at build/runtime to locate the API.

### Backend
- Azure Functions (Python) app that exposes a HTTP-trigger function with two req methods:
  - POST `/tasks` inserts todo items into Azure Table Storage.
  - GET (`/tasks`) retrieves todo items by partition key.
- Storage access is centralized in `backend/shared/table.py`, which expects:
  - `AZURE_TABLES_CONNECTION_STRING` – Table Storage connection string.
  - `TASKS_TABLE_NAME` – Table name to create/use.
- Designed to run locally with the Azure Functions Core Tools or in Azure on the Linux consumption plan.

### Infrastructure
- [`infrastructure/main.bicep`](infrastructure/main.bicep) provisions:
  - Storage account (Table Storage), Application Insights, and a consumption-based Function App.
  - Linux App Service plan and Web App to host the React frontend.
- Parameters allow per-environment customization for resource names, SKUs, runtime stacks, and table names.
- Deployment outputs include the Function App URL, Web App URL, and storage connection string for downstream configuration.

## Prerequisites
- Node.js 20 LTS or later and npm (required by Vite and the App Service Node runtime stack).
- Python 3.11 (matches the default `python|3.11` runtime configured for the Function App).
- [Azure CLI](https://learn.microsoft.com/cli/azure/) 2.72.0. NOTE: 2.73.0 exposes some errors when deploying. [Issue](https://github.com/Azure/azure-cli/issues/31581)
- [Azure Functions Core Tools](https://learn.microsoft.com/azure/azure-functions/functions-run-local) v4.
- [Azurite](https://learn.microsoft.com/azure/storage/common/storage-use-azurite) (Docker image or npm package) **or** an Azure Storage account with Table Storage enabled.
- Optional: [Azure Static Web Apps CLI](https://learn.microsoft.com/azure/static-web-apps/cli) or deployment tooling if you plan to automate frontend deployments.

## Local Development

### 1. Clone the repository
```bash
git clone https://github.com/<your-org>/cloud-todo.git
cd cloud-todo
```

### 2. Start Table Storage locally (choose one)
- **Azurite Docker container. NOT TESTED**
  ```bash
  docker run --name azurite -p 10000:10000 -p 10001:10001 -p 10002:10002 mcr.microsoft.com/azure-storage/azurite azurite --tableHost 0.0.0.0 --blobHost 0.0.0.0 --queueHost 0.0.0.0
  ```
  Use the connection string:
  `UseDevelopmentStorage=true`

- **Azurite npm package**
  ```bash
  npx azurite --location ./data --debug ./debug.log --tableHost 0.0.0.0
  ```

- **Azure Storage account**
  Use the real connection string from the Azure portal if you want to test against cloud resources.

### 3. Backend (Azure Functions)
1. Create and activate a virtual environment, then install dependencies:
   ```bash
   cd backend
   python -m venv .venv
   source .venv/bin/activate  # Windows: .venv\Scripts\activate
   pip install -r requirements.txt
   ```
2. Copy the sample settings file and provide your storage values:
   ```bash
   cp local.settings.json.example local.settings.json
   ```
   Update `local.settings.json`:
   - `AZURE_TABLES_CONNECTION_STRING` – connection string from Azurite or Azure Storage.
   - `TASKS_TABLE_NAME` – table to store todos (e.g., `Tasks`).
3. Start the Functions host:
   ```bash
   func start
   ```
   The HTTP endpoints will be available at `http://localhost:7071/api/tasks`.

### 4. Frontend (React)
1. Install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. Create `.env` based on `.env.example` (if present) or define `VITE_FUNCTIONS_BASE_URL` manually:
   ```bash
   cp .env.example .env
   ```
3. Start the development server:
   ```bash
   npm run dev
   ```
   Vite serves the SPA on `http://localhost:5173` by default. API requests proxy to the Functions host URL you configured.

#### Production build configuration
- For production builds, set the frontend environment in `frontend/.env.production` (or `.env.production.local`) before running `npm run build`.
- At minimum, define:
  ```bash
  VITE_FUNCTIONS_BASE_URL=https://<function-app-name>.azurewebsites.net/api
  ```
- Only variables prefixed with `VITE_` are embedded by Vite. If this file is missing or the value is empty, the built app will default to `http://localhost:7071/api` and calls will fail in Azure.

## Deploying to Azure

### 1. Provision infrastructure with Bicep
```bash
# Log in and select your subscription
az login
az account set --subscription <subscription-id>

# Deploy the template to an existing resource group
az deployment group create \
  --resource-group <resource-group-name> \
  --template-file infrastructure/main.bicep \
  --parameters @infrastructure/parameters/dev.parameters.json
```
> **Example:**
```bash
az deployment group create \
  --resource-group cldtododev-rg \
  --template-file infrastructure/main.bicep \
  --parameters @infrastructure/parameters/dev.parameters.json
```
Capture the deployment outputs (Function App name/URL, Web App name/URL, storage connection string):
```bash
az deployment group show \
  --resource-group <resource-group-name> \
  --name <deployment-name> \
  --query "properties.outputs"
```
> **Example:**

```bash
az deployment group show \
  --resource-group cldtododev-rg \
  --name main \
  --query "properties.outputs"
```

Replace `cldtododev-rg` and `main` with your actual deployment name if it differs.


### 2. Configure application settings
- **Function App** (`az functionapp config appsettings set` or Portal):
  - `AZURE_TABLES_CONNECTION_STRING` = storage connection string output.
  - `TASKS_TABLE_NAME` = table name used in deployment parameters (default `todos`).
  - Ensure `AzureWebJobsStorage` is populated (Bicep sets this automatically).

- **App Service (Web App)**:
  - `VITE_FUNCTIONS_BASE_URL` = `https://<function-app-name>.azurewebsites.net/api` (or a custom domain).
  - Optional: `SCM_DO_BUILD_DURING_DEPLOYMENT` = `true` if using App Service build automation.

### 3. Deploy application code
- **Backend**
  ```bash
  cd backend
  func azure functionapp publish <function-app-name>
  ```
  # Example: Publish to Azure Function App named `cldtododev-func`
  ```bash
  func azure functionapp publish cldtododev-func
  ```

  This packages the Functions project and publishes it to the provisioned Function App.

- **Frontend**
  ```bash
  cd frontend
  npm install
  npm run build
  az webapp deploy \
    --resource-group <resource-group-name> \
    --name <web-app-name> \
    --src-path dist
  ```
  If this does not work, compress the dist path, and deploy the zip. If doing it this way, you need to add a env variable: WEBSITE_RUN_FROM_PACKAGE=1
  **Example**
    ```bash
  Compress-Archive -Path .\dist\* -DestinationPath dist.zip -Force
  ```
  
  Alternatively, configure your CI/CD pipeline to build the Vite project and deploy the `dist` artifacts.

## Known Limitations & Assumptions
- Authentication/authorization is not implemented; all endpoints are anonymous and should not be exposed publicly without additional protection.
- Todo items support creation and listing only—no update, delete, or completion workflows are provided.
- The infrastructure template defaults to the `Standard_LRS` storage SKU and consumption-tier Function App. Adjust SKUs to meet production requirements.
- Table Storage is used as a lightweight persistence layer; there is no migration or schema management beyond table creation.
- Client-side configuration expects a single Functions API endpoint; multi-environment routing must be handled externally (e.g., via separate deployments).


## Current Status & reflection
- NOT WORKING
- Frontend, backend and infra deployment work on their own, but integration of the stack was left unfinished due to time restrictions

I was able to create the project, with its individual deliverables, but there were a lot of hurdles along the way. 
*Workflow:*
1. Initil thoughts and plan on sublime
2. ChatGPT to understand the technologies better (mainly bicep)
3. Codex to create a plan and execute its steps (frontend, backend, infrastructure, README.md update)
4. Clone locally, get the project running in a local environment
5. Pivot to infrastructure deployment

*Reflection*
I used ChatGPT to understand Bicep better, then requested Codex to create a plan for the project. 
Looking back, I should have used more time on the prompts that I was using. For example refine them with other instances of ChatGPT or other providers. 
It was my first time using Codex Plan, and I did not realize in the UI where you could modify the tasks it had come up with. If I had checked them, I could have prevented a few of the mistakes it made.
After letting Codex execute the plan, checking the code it made, and pull requesting the changes, I pulled the repo locally.

After some difficulty, I got the functions running with a local Azurite instance. 
Getting the frontend running was somewhat trivial to me. That part of the project was probably the one that I was most comfortable with, but I didn't have much time to spend on it because of the problems in the backend.
I couldn't understand why I couldn't get anything to print in the terminal. print / logging.info / logging.error calls were not working. After spending too much time trying to get the local backend and integration to work, I decided to pivot to cloud deployment.
With that part of the project came a lot of unfamiliar tech, and a lot of time was spent on very basic errors.
Using Cursor, I was finally able to get the infra cloud deployment working. I was also able to deploy the Azure Function app. But with the web app came a lot of problems. I was able to build it locally, but for some reason trying to deploy the dist was not working. First I tried to deploy the dist path -- didn't work, the command couldn't find the path or it was "unauthorized" to do so. Tried to compress and deploy the zip -- did somewhat work, but the page was not showing correctly.
After that, I had to stop development and start wrapping up.

I learned a lot during this project so I would say this was a success, given the time restriction. I did know that finishing the project with so much unfamiliar tech in such a short time would be due to pure luck. Nevertheless, it is disappointing to return a project in such a sorry state.