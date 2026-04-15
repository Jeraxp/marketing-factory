// Custom Domain Configuration for Container App
// Adds taskdun.com.br and www.taskdun.com.br to the Container App

param containerAppName string = 'website'
param customDomain string = 'taskdun.com.br'
param wwwDomain string = 'www.taskdun.com.br'
param location string = 'eastus'

resource containerApp 'Microsoft.App/containerApps@2023-05-01' existing = {
  name: containerAppName
}

// Note: Before running this, you need to:
// 1. Add CNAME record: taskdun.com.br -> website.icyforest-a89e6723.eastus.azurecontainerapps.io
// 2. Add CNAME record: www.taskdun.com.br -> website.icyforest-a89e6723.eastus.azurecontainerapps.io
// 3. Add TXT record for validation: asuid.taskdun.com.br -> [Container App Custom Domain Verification ID]

output containerAppFQDN string = containerApp.properties.configuration.ingress.fqdn
output instructions string = 'Add CNAME records in Azure DNS before applying custom domain'
