import os
import sys

if __name__ == '__main__':
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'sentiment_project.settings')
    from django.core.management import execute_from_command_line
    
    args = sys.argv
    if len(args) == 1:
        args = [sys.argv[0], 'runserver', '127.0.0.1:5000']
    execute_from_command_line(args)
