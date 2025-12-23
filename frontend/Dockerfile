FROM node:18-alpine

WORKDIR /app

# Install dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Expose Vite port
EXPOSE 5173

# Use polling for hot reload when files are mounted from the host
ENV CHOKIDAR_USEPOLLING=true

# Run the development server. The --host flag makes Vite listen on 0.0.0.0
CMD ["npm", "run", "dev", "--", "--host", "--port", "5173"]