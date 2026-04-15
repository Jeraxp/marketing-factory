// Taskdun Production Infrastructure
// Site Principal: Azure Static Web Apps
// Blog WordPress: Azure App Service + MySQL Flexible Server

@description('Location for all resources')
param location string = 'brazilsouth'

@description('Environment name')
param environmentName string = 'prod'

@description('WordPress admin username')
@secure()
param wordpressAdminUser string

@description('WordPress admin password')
@secure()
param wordpressAdminPassword string

@description('MySQL admin username')
@secure()
param mysqlAdminUser string

@description('MySQL admin password')
@secure()
param mysqlAdminPassword string

// Variables
var appServicePlanName = 'asp-taskdun-${environmentName}'
var appServiceName = 'app-taskdun-blog-${environmentName}'
var mysqlServerName = 'mysql-taskdun-${environmentName}-${uniqueString(resourceGroup().id)}'
var mysqlDatabaseName = 'wordpress'

// App Service Plan (B1 para começar)
resource appServicePlan 'Microsoft.Web/serverfarms@2023-12-01' = {
  name: appServicePlanName
  location: location
  kind: 'linux'
  sku: {
    name: 'B1'
    tier: 'Basic'
    capacity: 1
  }
  properties: {
    reserved: true // Linux
  }
}

// MySQL Flexible Server
resource mysqlServer 'Microsoft.DBforMySQL/flexibleServers@2023-12-30' = {
  name: mysqlServerName
  location: location
  sku: {
    name: 'Standard_B1ms'
    tier: 'Burstable'
  }
  properties: {
    version: '8.0.21'
    administratorLogin: mysqlAdminUser
    administratorLoginPassword: mysqlAdminPassword
    storage: {
      storageSizeGB: 20
      autoGrow: 'Enabled'
    }
    backup: {
      backupRetentionDays: 7
      geoRedundantBackup: 'Disabled'
    }
    highAvailability: {
      mode: 'Disabled'
    }
  }
}

// MySQL Database
resource mysqlDatabase 'Microsoft.DBforMySQL/flexibleServers/databases@2023-12-30' = {
  parent: mysqlServer
  name: mysqlDatabaseName
  properties: {
    charset: 'utf8mb4'
    collation: 'utf8mb4_unicode_ci'
  }
}

// Firewall rule to allow Azure services
resource mysqlFirewallRule 'Microsoft.DBforMySQL/flexibleServers/firewallRules@2023-12-30' = {
  parent: mysqlServer
  name: 'AllowAzureServices'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

// App Service (WordPress)
resource appService 'Microsoft.Web/sites@2023-12-01' = {
  name: appServiceName
  location: location
  kind: 'app,linux'
  properties: {
    serverFarmId: appServicePlan.id
    httpsOnly: true
    siteConfig: {
      linuxFxVersion: 'WORDPRESS|6.4'
      alwaysOn: true
      http20Enabled: true
      minTlsVersion: '1.2'
      appSettings: [
        {
          name: 'DATABASE_HOST'
          value: '${mysqlServer.properties.fullyQualifiedDomainName}'
        }
        {
          name: 'DATABASE_NAME'
          value: mysqlDatabaseName
        }
        {
          name: 'DATABASE_USERNAME'
          value: mysqlAdminUser
        }
        {
          name: 'DATABASE_PASSWORD'
          value: mysqlAdminPassword
        }
        {
          name: 'WORDPRESS_ADMIN_USER'
          value: wordpressAdminUser
        }
        {
          name: 'WORDPRESS_ADMIN_PASSWORD'
          value: wordpressAdminPassword
        }
        {
          name: 'WORDPRESS_ADMIN_EMAIL'
          value: 'jera@taskdun.com.br'
        }
        {
          name: 'WEBSITES_ENABLE_APP_SERVICE_STORAGE'
          value: 'true'
        }
      ]
    }
  }
}

// Outputs
output appServiceHostName string = appService.properties.defaultHostName
output mysqlServerFQDN string = mysqlServer.properties.fullyQualifiedDomainName
output resourceGroupName string = resourceGroup().name
