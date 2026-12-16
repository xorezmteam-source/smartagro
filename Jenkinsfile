pipeline {
    agent any

    triggers {
        pollSCM('H */6 * * *')
    }

    environment {
        OLLAMA_API_BASE = 'http://host.docker.internal:11434'
        NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co'
        NEXT_PUBLIC_SUPABASE_ANON_KEY = 'build-placeholder'
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('Open-Data, PubMed/arXiv & UCI Biology Double Training') {
            steps {
                sh '''
                    docker run --rm --volumes-from jenkins -w "$PWD" --add-host=host.docker.internal:host-gateway python:3.12-slim \
                        sh -c "pip install -q requests numpy && python scripts/collect_open_agro_data.py && python scripts/collect_scientific_rag.py && python scripts/collect_uci_biology_data.py && python scripts/build_rag_vectors.py && python scripts/train_local_ai.py --skip-ollama"
                '''
            }
        }

        stage('TypeScript & Next.js Build') {
            steps {
                sh '''
                    docker run --rm --volumes-from jenkins -w "$PWD" node:20-slim \
                        sh -c "npm ci --no-audit --no-fund && npx tsc --noEmit && npm run build"
                '''
            }
        }
    }
}
