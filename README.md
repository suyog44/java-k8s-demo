# java-demo

Run locally:      mvn spring-boot:run      then open http://localhost:8080
Build image:      docker build -t YOUR_DOCKERHUB_NAME/java-demo:1.0 .

Replace YOUR_DOCKERHUB_NAME in k8s/deployment.yaml
and YOUR_GITHUB_NAME in argocd/application.yaml.
