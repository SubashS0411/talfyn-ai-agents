FROM node:20-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy application source code
COPY . .

# Ensure uploads directory exists
RUN mkdir -p uploads

# Expose ports (5000 for Docker compose, 8000 for default)
EXPOSE 5000 8000

CMD ["node", "server.js"]
