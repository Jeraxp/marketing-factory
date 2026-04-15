const AWS = require('aws-sdk');
const bedrock = new AWS.BedrockRuntime({region: 'us-east-1'});

let conversationHistory = [];

async function chatWithTAILA(userMessage) {
  conversationHistory.push({
    role: "user",
    content: [{ text: userMessage }]
  });
  
  const response = await bedrock.converse({
    modelId: "us.anthropic.claude-3-5-sonnet-20241022-v2:0",
    messages: conversationHistory
  });
  
  conversationHistory.push({
    role: "assistant",
    content: response.output.message.content
  });
  
  return response.output.message.content[0].text;
}

module.exports = { chatWithTAILA };