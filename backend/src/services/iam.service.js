import { 
  ListUsersCommand,
  CreateUserCommand,
  CreateAccessKeyCommand,
  AttachUserPolicyCommand,
  ListAttachedUserPoliciesCommand,
  GetUserCommand
} from '@aws-sdk/client-iam';
import { GetCallerIdentityCommand } from '@aws-sdk/client-sts';
import { iamClient, stsClient } from '../config/iam.js';

// Verificar identidade atual
export async function getCurrentIdentity() {
  try {
    const command = new GetCallerIdentityCommand({});
    const response = await stsClient.send(command);
    return {
      userId: response.UserId,
      account: response.Account,
      arn: response.Arn
    };
  } catch (error) {
    console.error('❌ Erro ao obter identidade:', error.message);
    throw error;
  }
}

// Listar usuários IAM
export async function listIAMUsers() {
  try {
    const command = new ListUsersCommand({});
    const response = await iamClient.send(command);
    return response.Users;
  } catch (error) {
    console.error('❌ Erro ao listar usuários:', error.message);
    throw error;
  }
}

// Criar novo usuário IAM
export async function createIAMUser(userName) {
  try {
    const command = new CreateUserCommand({ UserName: userName });
    const response = await iamClient.send(command);
    console.log(`✅ Usuário ${userName} criado com sucesso`);
    return response.User;
  } catch (error) {
    console.error('❌ Erro ao criar usuário:', error.message);
    throw error;
  }
}

// Criar chaves de acesso para usuário
export async function createAccessKey(userName) {
  try {
    const command = new CreateAccessKeyCommand({ UserName: userName });
    const response = await iamClient.send(command);
    console.log(`✅ Chaves criadas para ${userName}`);
    return {
      accessKeyId: response.AccessKey.AccessKeyId,
      secretAccessKey: response.AccessKey.SecretAccessKey
    };
  } catch (error) {
    console.error('❌ Erro ao criar chaves:', error.message);
    throw error;
  }
}

// Anexar política ao usuário
export async function attachPolicyToUser(userName, policyArn) {
  try {
    const command = new AttachUserPolicyCommand({
      UserName: userName,
      PolicyArn: policyArn
    });
    await iamClient.send(command);
    console.log(`✅ Política anexada ao usuário ${userName}`);
  } catch (error) {
    console.error('❌ Erro ao anexar política:', error.message);
    throw error;
  }
}

// Listar políticas do usuário
export async function listUserPolicies(userName) {
  try {
    const command = new ListAttachedUserPoliciesCommand({ UserName: userName });
    const response = await iamClient.send(command);
    return response.AttachedPolicies;
  } catch (error) {
    console.error('❌ Erro ao listar políticas:', error.message);
    throw error;
  }
}

// Obter informações do usuário
export async function getUserInfo(userName) {
  try {
    const command = new GetUserCommand({ UserName: userName });
    const response = await iamClient.send(command);
    return response.User;
  } catch (error) {
    console.error('❌ Erro ao obter informações:', error.message);
    throw error;
  }
}
