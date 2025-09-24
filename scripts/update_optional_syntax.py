import os
import re
from typing import List, Set

def process_file(file_path: str) -> None:
    """处理单个文件，将 Optional[Type] 替换为 Type | None"""
    with open(file_path, 'r', encoding='utf-8') as f:
        content = f.read()

    # 1. 检查是否需要处理这个文件
    if 'Optional' not in content:
        return

    # 2. 处理导入语句
    # 首先处理 from typing import ... 语句
    lines = content.split('\n')
    new_lines = []
    
    for line in lines:
        if line.startswith('from typing import'):
            # 分解导入项
            imports = line.replace('from typing import', '').split(',')
            # 过滤并重组导入项
            filtered_imports = [imp.strip() for imp in imports if imp.strip() != 'Optional']
            if filtered_imports:
                new_lines.append('from typing import ' + ', '.join(filtered_imports))
        else:
            new_lines.append(line)
    
    content = '\n'.join(new_lines)

    # 3. 替换 Optional[Type] 为 Type | None
    def replace_optional(match):
        inner_type = match.group(1)
        # 如果已经是 | None 格式，不要重复添加
        if '| None' in inner_type:
            return inner_type
        # 处理可能的空格
        inner_type = inner_type.strip()
        # 如果类型是字符串（被引号包围），保持使用 Optional
        if inner_type.startswith('"') or inner_type.startswith("'"):
            return f"Optional[{inner_type}]"
        return f"{inner_type} | None"

    # 处理普通的 Optional[Type] 模式
    content = re.sub(
        r'Optional\[([\w\[\], "\'.<>{}]+)\]',
        replace_optional,
        content
    )

    # 4. 修复可能的重复 | None
    content = re.sub(r'\| None \| None', '| None', content)
    
    # 5. 修复可能的多余空行
    content = re.sub(r'\n\n\n+', '\n\n', content)

    # 6. 写回文件
    with open(file_path, 'w', encoding='utf-8') as f:
        f.write(content)

def find_python_files(start_path: str) -> List[str]:
    """递归查找所有 Python 文件"""
    python_files = []
    for root, _, files in os.walk(start_path):
        for file in files:
            if file.endswith('.py'):
                python_files.append(os.path.join(root, file))
    return python_files

def main():
    """主函数"""
    # 设置起始目录
    models_dir = "server/backend/app/models"
    
    # 获取所有 Python 文件
    python_files = find_python_files(models_dir)
    
    # 处理每个文件
    processed_count = 0
    for file_path in python_files:
        try:
            process_file(file_path)
            processed_count += 1
            print(f"Processed: {file_path}")
        except Exception as e:
            print(f"Error processing {file_path}: {str(e)}")
    
    print(f"\nCompleted! Processed {processed_count} files.")

if __name__ == "__main__":
    main() 