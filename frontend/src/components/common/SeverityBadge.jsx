import { Badge } from "@/components/ui/badge";

export const SeverityBadge = ({ severity }) => {
  const colors = { 
    critical: 'bg-red-500/20 text-red-400 border-red-500/50', 
    high: 'bg-orange-500/20 text-orange-400 border-orange-500/50', 
    medium: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/50', 
    low: 'bg-blue-500/20 text-blue-400 border-blue-500/50' 
  };
  return (
    <Badge className={`${colors[severity] || 'bg-gray-500/20 text-gray-400'}`}>
      {severity?.toUpperCase()}
    </Badge>
  );
};

export const getSecretTypeLabel = (type) => {
  const labels = { 
    aws_access_key: 'AWS Access Key', 
    aws_secret_key: 'AWS Secret Key', 
    github_pat: 'GitHub PAT', 
    github_oauth: 'GitHub OAuth', 
    google_api_key: 'Google API Key', 
    mongodb_uri: 'MongoDB URI', 
    postgresql_uri: 'PostgreSQL URI', 
    mysql_uri: 'MySQL URI', 
    redis_uri: 'Redis URI', 
    stripe_live_secret: 'Stripe Live Key', 
    stripe_test_secret: 'Stripe Test Key', 
    openai_api_key: 'OpenAI Key', 
    slack_token: 'Slack Token', 
    discord_token: 'Discord Token', 
    jwt_token: 'JWT Token', 
    private_key: 'Private Key', 
    generic_secret: 'Secret', 
    generic_password: 'Password' 
  };
  return labels[type] || type.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
};

export default SeverityBadge;
