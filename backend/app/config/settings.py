from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # Database Settings
    DATABASE_URL: str


    class Config:
        env_file = ".env"

# Create a global instance of the settings to use throughout the app
settings = Settings()    
    # Future Module 1 (Auth) Settings you will need later
    # SECRET_KEY: str = "your-secret-key"
    # ALGORITHM: str = "HS256"
    # ACCESS_TOKEN_EXPIRE_MINUTES: int  = 30